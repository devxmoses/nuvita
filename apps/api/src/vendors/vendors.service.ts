import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { StorageService } from '../uploads/storage.service';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { PrismaService } from '../prisma/prisma.service';
import { slugify } from '../common/utils/slugify';
import { FindVendorsQueryDto } from './dto/find-vendors-query.dto';
import { paginate } from '../common/dto/paginated';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainEvent, VendorApprovedEvent } from '../events/domain-events';
import { CacheService } from '../cache/cache.service';
import { CacheNamespace } from '../cache/cache-keys';
import { DailyRow, dailySeries, sinceDays } from '../common/utils/daily-series';

@Injectable()
export class VendorsService {
  constructor(
    private readonly prisma:PrismaService,
    private readonly events:EventEmitter2,
    private readonly cache:CacheService,
    private readonly storage:StorageService,
  ){}

  // logoKey is a bucket key; readers get a URL resolved at read time
  private async withLogo<T extends {logoKey:string|null}>(vendor:T){
    return {...vendor, logoUrl: vendor.logoKey ? await this.storage.displayUrl(vendor.logoKey) : null};
  }
  async create(ownerId:string,createVendorDto: CreateVendorDto) {

    const slug = slugify(createVendorDto.slug ?? createVendorDto.name);
    return await this.prisma.$transaction(async (tx)=>{
      const vendor = await tx.vendor.create({
        data:{
          name:createVendorDto.name,
          description:createVendorDto.description,
          tagline:createVendorDto.tagline,
          city:createVendorDto.city,
          coverImageUrl:createVendorDto.coverImageUrl,
          brandColor:createVendorDto.brandColor,
          slug,
          ownerId,
        },
      });
      await tx.user.update({
        where:{id:ownerId},
        data:{isVendor:true},
      })
      return vendor;
    })
    
  }

  async findAll(query:FindVendorsQueryDto) {
    const { page, limit, sortBy, order } = query;

    const where = {isApproved:true};

    return this.cache.wrapList(
      CacheNamespace.Vendors,
      {page, limit, sortBy, order},
      60,
      async ()=>{
        const [data, total] = await this.prisma.$transaction([
          this.prisma.vendor.findMany({
            where,
            orderBy:{[sortBy]:order},
            skip:(page-1)*limit,
            take:limit,
            include:{_count:{select:{products:{where:{isActive:true}}}}},
          }),
          // the same `where`, or the total would count vendors the page omits
          this.prisma.vendor.count({where}),
        ]);
        return paginate (await Promise.all(data.map((vendor)=>this.withLogo(vendor))), total, page,limit);
      },
    );
  }

  findPending(){
    return this.prisma.vendor.findMany({
      where:{isApproved:false},
      orderBy:{createdAt:'asc'},
      include:{owner:{select:{id:true, name:true, email:true}}},
    });
  }

  async approve(id:string){
    const vendor = await this.findOne(id);
    if(vendor.isApproved) return vendor;

    const approved = await this.prisma.vendor.update({
      where:{id},
      data:{isApproved:true, approvedAt:new Date()},
    });

    this.events.emit(DomainEvent.VendorApproved, {
      vendorId:approved.id,
      vendorName:approved.name,
      ownerId:approved.ownerId,
    } satisfies VendorApprovedEvent);

    await this.cache.invalidate(CacheNamespace.Vendors);
    await this.cache.invalidate(CacheNamespace.Products);

    return approved;


  }

  async revokeApproval(id:string){
    await this.findOne(id);
    const revoked = await this.prisma.vendor.update({
      where:{id},
      data:{isApproved:false, approvedAt:null},
    });

    await this.cache.invalidate(CacheNamespace.Vendors);
    await this.cache.invalidate(CacheNamespace.Products);
  }


  async findOne(id: string) {
    const vendor = await this.prisma.vendor.findUnique({where:{id}});
    if(!vendor) throw new NotFoundException(`Vendor with ID ${id} not found`)
    return vendor;

  }

  // GET /vendors/:id is public: payout plumbing stays out of it
  async findPublic(id:string){
    const {stripeAccountId:_stripe, commissionRate:_rate, ...vendor} = await this.findOne(id);
    return this.withLogo(vendor);
  }

  // The public storefront: an approved vendor plus the numbers its header shows.
  // An unapproved vendor is a 404 here, exactly as if it did not exist.
  async findStorefront(slug:string){
    const vendor = await this.prisma.vendor.findUnique({
      where:{slug},
      include:{deliveryZones:{where:{isActive:true}, select:{id:true, name:true, city:true, state:true, country:true, fee:true, freeAbove:true}}},
    });
    if(!vendor || !vendor.isApproved) throw new NotFoundException(`Vendor "${slug}" not found`);

    const [productCount, rating, sold] = await this.prisma.$transaction([
      this.prisma.product.count({where:{vendorId:vendor.id, isActive:true}}),
      // weighted by review count, so one product with a single 5-star review
      // cannot outweigh a bestseller with hundreds of 4-star ones
      this.prisma.review.aggregate({where:{product:{vendorId:vendor.id}}, _avg:{rating:true}, _count:{_all:true}}),
      this.prisma.product.aggregate({where:{vendorId:vendor.id}, _sum:{soldCount:true}}),
    ]);

    const {ownerId:_owner, stripeAccountId:_stripe, commissionRate:_rate, ...publicVendor} = vendor;
    return {
      ...(await this.withLogo(publicVendor)),
      stats:{
        productCount,
        ratingAvg: rating._avg.rating ?? 0,
        ratingCount: rating._count._all,
        unitsSold: sold._sum.soldCount ?? 0,
      },
    };
  }

  // The vendor portal's switcher: every storefront the user owns, approved or not
  async findMine(ownerId:string){
    const vendors = await this.prisma.vendor.findMany({
      where:{ownerId},
      orderBy:{createdAt:'asc'},
      include:{_count:{select:{products:true, vendorOrders:true}}},
    });
    return Promise.all(vendors.map((vendor)=>this.withLogo(vendor)));
  }

  // Logo upload, step 1: a presigned PUT under this vendor's own prefix
  async presignLogo(vendorId:string, mimeType:string, bytes:number){
    await this.findOne(vendorId);
    return this.storage.presignUpload(`vendors/${vendorId}`, mimeType, bytes);
  }

  // Step 2: after the browser uploaded, record the key - once the object is
  // confirmed to exist - and remove the logo it replaces.
  async setLogo(vendorId:string, key:string){
    const vendor = await this.findOne(vendorId);
    // only a key issued for this vendor, or one vendor could claim another's upload
    if(!key.startsWith(`vendors/${vendorId}/`)){
      throw new BadRequestException('That key was not issued for this vendor');
    }
    await this.storage.statObject(key);

    const updated = await this.prisma.vendor.update({where:{id:vendorId}, data:{logoKey:key}});
    if(vendor.logoKey && vendor.logoKey !== key) await this.storage.delete(vendor.logoKey);
    await this.cache.invalidate(CacheNamespace.Vendors);
    return this.withLogo(updated);
  }

  async removeLogo(vendorId:string){
    const vendor = await this.findOne(vendorId);
    const updated = await this.prisma.vendor.update({where:{id:vendorId}, data:{logoKey:null}});
    if(vendor.logoKey) await this.storage.delete(vendor.logoKey);
    await this.cache.invalidate(CacheNamespace.Vendors);
    return this.withLogo(updated);
  }

  // Admin directory: every vendor regardless of approval, with its owner
  findAllForAdmin(){
    return this.prisma.vendor.findMany({
      orderBy:[{isApproved:'asc'}, {createdAt:'desc'}],
      include:{
        owner:{select:{id:true, name:true, email:true}},
        _count:{select:{products:true, vendorOrders:true}},
      },
    });
  }

  // The vendor dashboard: 30 days of sales, the order pipeline, best sellers and
  // anything about to run out. Cancelled vendor orders are excluded from sales.
  async stats(vendorId:string, days = 30){
    await this.findOne(vendorId);
    const since = sinceDays(days);

    const [daily, byStatus, totals, topProducts, lowStockProducts, lowStockVariants, rating] = await Promise.all([
      this.prisma.$queryRaw<DailyRow[]>`
        SELECT date_trunc('day', "createdAt") AS day, SUM("subtotal") AS amount, COUNT(*) AS count
        FROM "VendorOrder"
        WHERE "vendorId" = ${vendorId} AND "status" <> 'CANCELLED' AND "createdAt" >= ${since}
        GROUP BY 1 ORDER BY 1
      `,
      this.prisma.vendorOrder.groupBy({by:['status'], where:{vendorId}, _count:{_all:true}, orderBy:{status:'asc'}}),
      this.prisma.vendorOrder.aggregate({
        where:{vendorId, status:{not:'CANCELLED'}, createdAt:{gte:since}},
        _sum:{subtotal:true}, _count:{_all:true},
      }),
      this.prisma.product.findMany({
        where:{vendorId},
        orderBy:[{soldCount:'desc'}, {id:'asc'}],
        take:5,
        select:{id:true, name:true, soldCount:true, price:true, ratingAvg:true, stock:true},
      }),
      this.prisma.product.findMany({
        where:{vendorId, isActive:true, stock:{lte:5}, variants:{none:{}}},
        select:{id:true, name:true, stock:true},
        orderBy:{stock:'asc'},
        take:10,
      }),
      this.prisma.productVariant.findMany({
        where:{product:{vendorId, isActive:true}, isActive:true, stock:{lte:5}},
        select:{id:true, name:true, stock:true, product:{select:{id:true, name:true}}},
        orderBy:{stock:'asc'},
        take:10,
      }),
      this.prisma.review.aggregate({where:{product:{vendorId}}, _avg:{rating:true}, _count:{_all:true}}),
    ]);

    const revenue = totals._sum.subtotal ?? 0;
    const orders = totals._count._all;

    return {
      windowDays:days,
      revenue,
      orders,
      averageOrderValue: orders ? Math.round(revenue / orders) : 0,
      ratingAvg: rating._avg.rating ?? 0,
      ratingCount: rating._count._all,
      series: dailySeries(daily, days),
      ordersByStatus: Object.fromEntries(byStatus.map((row)=>[row.status, row._count._all])),
      topProducts,
      lowStock:[
        ...lowStockProducts.map((p)=>({productId:p.id, name:p.name, stock:p.stock})),
        ...lowStockVariants.map((v)=>({productId:v.product.id, variantId:v.id, name:`${v.product.name} (${v.name})`, stock:v.stock})),
      ].sort((a, b)=>a.stock - b.stock),
    };
  }

  // The vendor's own catalogue for the portal: inactive products included, which
  // the public listing deliberately hides
  async findProductsForOwner(vendorId:string){
    await this.findOne(vendorId);
    const products = await this.prisma.product.findMany({
      where:{vendorId},
      orderBy:[{isActive:'desc'}, {updatedAt:'desc'}],
      include:{
        category:{select:{id:true, name:true, slug:true}},
        images:{orderBy:[{position:'asc'}, {createdAt:'asc'}], take:1},
        variants:{orderBy:{price:'asc'}},
      },
      omit:{details:true},
    });
    return Promise.all(products.map(async (product)=>({
      ...product,
      images:await Promise.all(product.images.map(async (image)=>({...image, url:await this.storage.displayUrl(image.key)}))),
    })));
  }

  async update(id: string, updateVendorDto: UpdateVendorDto) {
    await this.findOne(id);
    const {slug, ...rest} = updateVendorDto;
    const vendor = await this.prisma.vendor.update({
      where:{id},
      data:{
        ...rest,
        ...(slug ? {slug: slugify(slug)}:{}), //slug
      }
    });
    // vendor cards and product cards both show the vendor's name and city
    await this.cache.invalidate(CacheNamespace.Vendors);
    await this.cache.invalidate(CacheNamespace.Products);
    return vendor;
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.vendor.delete({where:{id}});
  }
}
