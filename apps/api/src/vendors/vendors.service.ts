import { Injectable, NotFoundException } from '@nestjs/common';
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

@Injectable()
export class VendorsService {
  constructor(
    private readonly prisma:PrismaService,
    private readonly events:EventEmitter2,
    private readonly cache:CacheService,
  ){}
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
        return paginate (data, total, page,limit);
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

    const {ownerId:_owner, ...publicVendor} = vendor;
    return {
      ...publicVendor,
      stats:{
        productCount,
        ratingAvg: rating._avg.rating ?? 0,
        ratingCount: rating._count._all,
        unitsSold: sold._sum.soldCount ?? 0,
      },
    };
  }

  // The vendor portal's switcher: every storefront the user owns, approved or not
  findMine(ownerId:string){
    return this.prisma.vendor.findMany({
      where:{ownerId},
      orderBy:{createdAt:'asc'},
      include:{_count:{select:{products:true, vendorOrders:true}}},
    });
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

  // The vendor's own catalogue for the portal: inactive products included, which
  // the public listing deliberately hides
  async findProductsForOwner(vendorId:string){
    await this.findOne(vendorId);
    return this.prisma.product.findMany({
      where:{vendorId},
      orderBy:[{isActive:'desc'}, {updatedAt:'desc'}],
      include:{
        category:{select:{id:true, name:true, slug:true}},
        images:{orderBy:[{position:'asc'}, {createdAt:'asc'}], take:1},
        variants:{orderBy:{price:'asc'}},
      },
    });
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
