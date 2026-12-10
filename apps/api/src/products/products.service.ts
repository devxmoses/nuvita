import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { slugify } from '../common/utils/slugify';
import { PrismaService } from '../prisma/prisma.service';
import { FindProductsQueryDto } from './dto/find-products-query.dto';
import { paginate } from '../common/dto/paginated';
import { expandSegments } from './segment-hierarchy';
import { CacheService } from '../cache/cache.service';
import { CacheNamespace } from '../cache/cache-keys';
import { Prisma } from '../../generated/prisma/browser';
import { Segment } from '../../generated/prisma/enums';
import { StorageService } from '../uploads/storage.service';

// What a product card needs, and nothing a card does not show. Listings are the
// hottest read in the app, so they never pull descriptions or detail sections.
const CARD_INCLUDE = {
  vendor: { select: { id: true, name: true, slug: true, city: true } },
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }], take: 1 },
  variants: {
    where: { isActive: true },
    orderBy: { price: 'asc' },
    select: { id: true, name: true, price: true, stock: true },
  },
} satisfies Prisma.ProductInclude;

const MAX_ATTRIBUTE_KEYS = 20;
const MAX_ATTRIBUTE_VALUES = 30;

// The scope a facet count is computed over: everything a listing filters on
// except the facets themselves, or ticking "Organic" would make every other
// dietary option count zero.
type FacetScope = Pick<
  FindProductsQueryDto,
  'vendorId' | 'categoryId' | 'segments' | 'speciesId' | 'q' | 'market' | 'category' | 'kind' | 'deals'
>;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma:PrismaService,
    private readonly cache:CacheService,
    private readonly storage:StorageService,
  ){}

  // Prisma's connect/set throws P2025 for a missing id, which the global filter
  // maps to a 404 that says nothing useful. Checking first names the bad ids.
  private async assertSpeciesExist(speciesIds:string[]){
    if(!speciesIds.length) return;

    const found = await this.prisma.species.findMany({
      where:{id:{in:speciesIds}},
      select:{id:true},
    });

    const foundIds = new Set(found.map((s)=>s.id));
    const missing = speciesIds.filter((id)=>!foundIds.has(id));

    if(missing.length){
      throw new NotFoundException(`Species not found: ${missing.join(', ')}`);
    }
  }

  // A category and everything under it, so filtering by "Pets" also finds
  // products filed under "Pets > Equipment > Feeders".
  private async descendantCategoryIds(rootId:string):Promise<string[]>{
    const rows = await this.prisma.$queryRaw<{id:string}[]>`
      WITH RECURSIVE subtree AS (
        SELECT "id" FROM "Category" WHERE "id" = ${rootId}
        UNION
        SELECT c."id" FROM "Category" c
        JOIN subtree s ON c."parentId" = s."id"
      )
      SELECT "id" FROM subtree
    `;

    return rows.map((row)=>row.id);
  }

  // Every category under every top-level category of a market. A market only
  // tags its roots; subcategories belong to it through their parent.
  private async marketCategoryIds(marketSlug:string):Promise<string[]>{
    const rows = await this.prisma.$queryRaw<{id:string}[]>`
      WITH RECURSIVE subtree AS (
        SELECT c."id" FROM "Category" c
        JOIN "Market" m ON m."id" = c."marketId"
        WHERE m."slug" = ${marketSlug}
        UNION
        SELECT c."id" FROM "Category" c
        JOIN subtree s ON c."parentId" = s."id"
      )
      SELECT "id" FROM subtree
    `;

    return rows.map((row)=>row.id);
  }

  private async categoryIdBySlug(slug:string):Promise<string|null>{
    const category = await this.prisma.category.findUnique({where:{slug}, select:{id:true}});
    return category?.id ?? null;
  }

  private assertSegmentsFitCategory(
    categorySegments:Segment[],
    productSegments:Segment[],
    categoryName:string,
  ){
    if(categorySegments.length === 0) return;

    const allowed = new Set(categorySegments);
    const offending = productSegments.filter((segment)=>!allowed.has(segment));

    if(offending.length){
      throw new BadRequestException(
        `Category "${categoryName}" only accepts ${categorySegments.join(', ')} ` +
        `products; got ${offending.join(', ')}`,
      );
    }
  }

  // attributes is free-form JSON to the database, so its shape is enforced here:
  // a small object of string lists, which is all the facet filter can match.
  private assertAttributes(attributes?:Record<string, unknown>){
    if(attributes === undefined) return;

    const entries = Object.entries(attributes);
    if(entries.length > MAX_ATTRIBUTE_KEYS){
      throw new BadRequestException(`attributes may have at most ${MAX_ATTRIBUTE_KEYS} keys`);
    }
    for(const [key, values] of entries){
      if(!/^[a-z][a-z0-9_]*$/.test(key)){
        throw new BadRequestException(`attribute key "${key}" must be lowercase letters, digits or underscores`);
      }
      if(!Array.isArray(values) || values.length > MAX_ATTRIBUTE_VALUES || values.some((v)=>typeof v !== 'string')){
        throw new BadRequestException(`attribute "${key}" must be a list of at most ${MAX_ATTRIBUTE_VALUES} strings`);
      }
    }
  }

  private assertPrices(price?:number, compareAtPrice?:number|null){
    if(price !== undefined && compareAtPrice != null && compareAtPrice <= price){
      throw new BadRequestException('compareAtPrice must be higher than price, or the offer shows a rise');
    }
  }

  private toJson(value:unknown){
    return value as Prisma.InputJsonValue;
  }

  // Rows store a key; the url is resolved per read (see StorageService.urlFor).
  private async withImageUrls<T extends {images:{key:string}[]}>(product:T){
    return {
      ...product,
      images: await Promise.all(
        product.images.map(async (image)=>({...image, url: await this.storage.displayUrl(image.key)})),
      ),
    };
  }

  async create(createProductDto:CreateProductDto){
    const slug = slugify(createProductDto.slug??createProductDto.name);

    if(createProductDto.categoryId){
      const category = await this.prisma.category.findUnique({
        where:{id:createProductDto.categoryId},
      });
      if(!category){
        throw new NotFoundException(
          `Category with ID ${createProductDto.categoryId} not found`
        )
      }
    }

    this.assertAttributes(createProductDto.attributes);
    this.assertPrices(createProductDto.price, createProductDto.compareAtPrice);

    const {speciesIds, attributes, details, ...rest} = createProductDto;

    if(speciesIds?.length){
      await this.assertSpeciesExist(speciesIds);
    }

    const product = await this.prisma.product.create({
      data:{
        ...rest,
        slug,
        stock: createProductDto.stock ?? 0,
        isActive:createProductDto.isActive??true,
        ...(attributes ? {attributes:this.toJson(attributes)} : {}),
        ...(details ? {details:this.toJson(details)} : {}),
        ...(speciesIds?.length
          ? {species:{connect:speciesIds.map((id)=>({id}))}}
          : {}),
      },
      include:{species:true},
    });

    await this.cache.invalidate(CacheNamespace.Products);

    return product;
  }

  // Builds the WHERE for a public listing. Returns null when a slug filter names
  // nothing, so the caller can answer with an empty page instead of ignoring it.
  private async buildWhere(query:FindProductsQueryDto|FacetScope, withFacets:boolean):Promise<Prisma.ProductWhereInput|null>{
    const {vendorId, categoryId, segments, speciesId, q, market, category, kind, deals} = query;
    const facets = withFacets ? (query as FindProductsQueryDto) : ({} as FindProductsQueryDto);

    const and:Prisma.ProductWhereInput[] = [];

    if(categoryId){
      and.push({categoryId:{in:await this.descendantCategoryIds(categoryId)}});
    }
    if(category){
      const rootId = await this.categoryIdBySlug(category);
      if(!rootId) return null;
      and.push({categoryId:{in:await this.descendantCategoryIds(rootId)}});
    }
    if(market){
      and.push({categoryId:{in:await this.marketCategoryIds(market)}});
    }

    if(q){
      and.push({
        OR:[
          {name:{contains:q, mode:'insensitive'}},
          {brand:{contains:q, mode:'insensitive'}},
          {description:{contains:q, mode:'insensitive'}},
        ],
      });
    }

    // values of one key widen, different keys narrow: Organic OR Vegan, AND Capsule
    if(facets.attrs?.length){
      const byKey = new Map<string, string[]>();
      for(const pair of facets.attrs){
        const split = pair.indexOf(':');
        const key = pair.slice(0, split);
        const values = byKey.get(key) ?? [];
        values.push(pair.slice(split + 1));
        byKey.set(key, values);
      }
      for(const [key, values] of byKey){
        and.push({
          OR: values.map((value)=>({attributes:{path:[key], array_contains:[value]}})),
        });
      }
    }

    if(facets.inStock){
      and.push({
        OR:[
          {stock:{gt:0}},
          {variants:{some:{isActive:true, stock:{gt:0}}}},
        ],
      });
    }

    return {
      // the public listing only shows live products from approved vendors
      isActive:true,
      vendor:{isApproved:true},
      ...(vendorId ? {vendorId} : {}),
      ...(segments?.length ? {segments:{hasSome:expandSegments(segments)}} : {}),
      ...(speciesId ? {species:{some:{id:speciesId}}} : {}),
      ...(kind ? {kind} : {}),
      ...(deals ? {compareAtPrice:{not:null}} : {}),
      ...(facets.ids?.length ? {id:{in:facets.ids}} : {}),
      ...(facets.brands?.length ? {brand:{in:facets.brands}} : {}),
      ...(facets.minPrice !== undefined || facets.maxPrice !== undefined
        ? {price:{
            ...(facets.minPrice !== undefined ? {gte:facets.minPrice} : {}),
            ...(facets.maxPrice !== undefined ? {lte:facets.maxPrice} : {}),
          }}
        : {}),
      ...(facets.minRating !== undefined ? {ratingAvg:{gte:facets.minRating}} : {}),
      ...(and.length ? {AND:and} : {}),
    };
  }

  async findAll(query:FindProductsQueryDto){
    const {page, limit, sortBy, order} = query;

    return this.cache.wrapList(
      CacheNamespace.Products,
      {...query},
      30,
      async ()=>{
        // inside the factory, so a cache hit skips the subtree queries too
        const where = await this.buildWhere(query, true);
        if(!where) return paginate([], 0, page, limit);

        // Two independent reads in parallel rather than one transaction: a
        // transaction pins a connection and adds BEGIN/COMMIT round trips, which
        // a busy page against a distant database cannot afford. The cost is that
        // a product created between the two reads can make the total briefly off
        // by one - harmless for a listing.
        const [rows, total] = await Promise.all([
          this.prisma.product.findMany({
            where,
            // id last, so products with equal sort values keep a stable order
            // across pages instead of shuffling between requests
            orderBy:[{[sortBy]:order}, {id:'asc'}],
            skip:(page-1)*limit,
            take:limit,
            include:CARD_INCLUDE,
            // detail sections are product-page only; cards never render them
            omit:{details:true},
          }),
          this.prisma.product.count({where}),
        ]);

        const data = await Promise.all(rows.map((row)=>this.withImageUrls(row)));
        return paginate(data, total, page, limit);
      },
    );
  }

  // Counts for the listing sidebar: brands, every attribute value, and the price
  // range, over the current scope. Computed in memory - the scope is one market
  // or category of an approved catalogue, small enough that one indexed read and
  // a pass over it beats a GROUP BY per facet.
  async facets(query:FacetScope){
    return this.cache.wrapList(
      CacheNamespace.Products,
      {view:'facets', ...query},
      60,
      async ()=>{
        const where = await this.buildWhere(query, false);
        const rows = where
          ? await this.prisma.product.findMany({
              where,
              select:{brand:true, price:true, attributes:true, ratingAvg:true, stock:true},
            })
          : [];

        const brands = new Map<string, number>();
        const attributes = new Map<string, Map<string, number>>();
        let min = Number.POSITIVE_INFINITY;
        let max = 0;

        for(const row of rows){
          if(row.brand) brands.set(row.brand, (brands.get(row.brand) ?? 0) + 1);
          min = Math.min(min, row.price);
          max = Math.max(max, row.price);

          const attrs = (row.attributes ?? {}) as Record<string, unknown>;
          for(const [key, values] of Object.entries(attrs)){
            if(!Array.isArray(values)) continue;
            const counts = attributes.get(key) ?? new Map<string, number>();
            for(const value of values){
              if(typeof value === 'string') counts.set(value, (counts.get(value) ?? 0) + 1);
            }
            attributes.set(key, counts);
          }
        }

        const sorted = (counts:Map<string, number>)=>
          [...counts].map(([value, count])=>({value, count})).sort((a, b)=>b.count - a.count || a.value.localeCompare(b.value));

        return {
          total: rows.length,
          brands: sorted(brands),
          attributes: Object.fromEntries([...attributes].map(([key, counts])=>[key, sorted(counts)])),
          price: rows.length ? {min, max} : null,
        };
      },
    );
  }

  // Everything the product page renders: the vendor card, breadcrumbs back to the
  // market, every image, the variants and the kind-specific detail sections.
  async findOne(id:string){
    const product = await this.prisma.product.findUnique({
      where:{id},
      include:{
        vendor:{
          select:{
            id:true, name:true, slug:true, city:true, tagline:true, isApproved:true,
            brandColor:true, coverImageUrl:true, createdAt:true,
          },
        },
        category:{
          select:{
            id:true, name:true, slug:true,
            market:{select:{id:true, slug:true, name:true}},
            parent:{select:{id:true, name:true, slug:true, market:{select:{id:true, slug:true, name:true}}}},
          },
        },
        images:{orderBy:[{position:'asc'}, {createdAt:'asc'}]},
        variants:{where:{isActive:true}, orderBy:{price:'asc'}},
        species:{select:{id:true, name:true, slug:true}},
      },
    });
    if(!product) throw new NotFoundException(`Product with ID ${id} not found`);
    return this.withImageUrls(product);
  }

  // More from the same category, best sellers first, for the product page rail
  async related(id:string, limit = 8){
    const product = await this.prisma.product.findUnique({where:{id}, select:{id:true, categoryId:true, vendorId:true}});
    if(!product) throw new NotFoundException(`Product with ID ${id} not found`);

    const rows = await this.prisma.product.findMany({
      where:{
        id:{not:id},
        isActive:true,
        vendor:{isApproved:true},
        OR:[
          ...(product.categoryId ? [{categoryId:product.categoryId}] : []),
          {vendorId:product.vendorId},
        ],
      },
      orderBy:[{soldCount:'desc'}, {id:'asc'}],
      take:Math.min(Math.max(limit, 1), 24),
      include:CARD_INCLUDE,
      omit:{details:true},
    });
    return Promise.all(rows.map((row)=>this.withImageUrls(row)));
  }

  async update(id:string,updateProductDto:UpdateProductDto){
    const current = await this.prisma.product.findUnique({where:{id}});
    if(!current) throw new NotFoundException(`Product with ID ${id} not found`);

    if(updateProductDto.categoryId){
      const category = await this.prisma.category.findUnique({
        where:{id:updateProductDto.categoryId},
      });
      if(!category){
        throw new NotFoundException(
          `Category with ID ${updateProductDto.categoryId} not found`
        )
      }

      const existing = await this.prisma.product.findUniqueOrThrow({
        where:{id},
        select:{segments:true},
      });
      this.assertSegmentsFitCategory(
        category.segments,
        updateProductDto.segments ?? existing.segments,
        category.name,
      );
    }

    this.assertAttributes(updateProductDto.attributes);
    // checked against the prices in force after the patch, like segments above
    this.assertPrices(
      updateProductDto.price ?? current.price,
      updateProductDto.compareAtPrice !== undefined ? updateProductDto.compareAtPrice : current.compareAtPrice,
    );

    const {slug,speciesIds, attributes, details, ...rest} = updateProductDto;
    if(speciesIds){
      await this.assertSpeciesExist(speciesIds);
    }

    const product = await this.prisma.product.update({
      where:{id},
      data:{
        ...rest,
        ...(slug?{slug:slugify(slug)}:{}),
        ...(attributes ? {attributes:this.toJson(attributes)} : {}),
        ...(details ? {details:this.toJson(details)} : {}),
        ...(speciesIds?{species:{set:speciesIds.map((sid)=>({id:sid}))}}:{}),
      },
      include:{species:true},
    })

    await this.cache.invalidate(CacheNamespace.Products);

    return product;
  }

  async remove(id: string){
    const existing = await this.prisma.product.findUnique({where:{id}, select:{id:true}});
    if(!existing) throw new NotFoundException(`Product with ID ${id} not found`);
    const deleted = await this.prisma.product.delete({where:{id}});
    await this.cache.invalidate(CacheNamespace.Products);
    return deleted;
  }
}
