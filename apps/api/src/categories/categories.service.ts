import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { slugify } from '../common/utils/slugify';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { CacheNamespace } from '../cache/cache-keys';
import { Prisma } from '../../generated/prisma/client';

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma:PrismaService,
    private readonly cache:CacheService,
  ){}

  // the navigation tree and every product listing filtered by category read
  // categories, so a category write drops both
  private async invalidate(){
    await this.cache.invalidate(CacheNamespace.Markets);
    await this.cache.invalidate(CacheNamespace.Products);
  }

  private async assertMarketExists(marketId?:string){
    if(!marketId) return;
    const market = await this.prisma.market.findUnique({where:{id:marketId}, select:{id:true}});
    if(!market) throw new NotFoundException(`Market with ID ${marketId} not found`);
  }

  private async ancestorCategoryIds(startId:string):Promise<string[]>{
    const rows = await this.prisma.$queryRaw<{id:string}[]>`
      WITH RECURSIVE ancestors AS (
        SELECT "id", "parentId" FROM "Category" WHERE "id" = ${startId}
        UNION
        SELECT c."id", c."parentId" FROM "Category" c
        JOIN ancestors a ON c."id" = a."parentId"
      )
      SELECT "id" FROM ancestors
    `;

    return rows.map((row)=>row.id);
  }


  async create(createCategoryDto: CreateCategoryDto) {
    const slug = slugify(createCategoryDto.slug ?? createCategoryDto.name);

    if(createCategoryDto.parentId){
      const parent = await this.prisma.category.findUnique({ where:{id: createCategoryDto.parentId}})
      if(!parent) throw new NotFoundException(`Parent category with ID ${createCategoryDto.parentId} not found`)
    }


    await this.assertMarketExists(createCategoryDto.marketId);

    const {filters, ...rest} = createCategoryDto;
    const category = await this.prisma.category.create({
      data:{
        ...rest,
        slug,
        ...(filters ? {filters: filters as unknown as Prisma.InputJsonValue} : {}),
      }
    });
    await this.invalidate();
    return category;

  }

  findAll() {
    return this.prisma.category.findMany({
      include:{children:true},
      orderBy:[{position:'asc'}, {name:'asc'}],
    });
  }

  // What a category listing page needs: the category, its subcategories, and the
  // trail back to its market for breadcrumbs. Filters are inherited: a
  // subcategory with none of its own shows its parent's facets.
  async findBySlug(slug:string){
    const category = await this.prisma.category.findUnique({
      where:{slug},
      include:{
        market:{select:{id:true, slug:true, name:true}},
        children:{orderBy:[{position:'asc'}, {name:'asc'}], select:{id:true, name:true, slug:true}},
        parent:{
          select:{
            id:true, name:true, slug:true, filters:true,
            market:{select:{id:true, slug:true, name:true}},
            children:{orderBy:[{position:'asc'}, {name:'asc'}], select:{id:true, name:true, slug:true}},
          },
        },
      },
    });
    if(!category) throw new NotFoundException(`Category "${slug}" not found`);

    const ownFilters = Array.isArray(category.filters) ? category.filters : [];
    const inherited = category.parent && Array.isArray(category.parent.filters) ? category.parent.filters : [];

    return {
      ...category,
      market: category.market ?? category.parent?.market ?? null,
      filters: ownFilters.length ? ownFilters : inherited,
      // a subcategory page lists its siblings, so the shopper can move sideways
      siblings: category.parent?.children ?? [],
    };
  }

  async findOne(id: string) {
   const category = await this.prisma.category.findUnique({
    where:{id},
    include:{children:true},
   });
   if(!category) throw new NotFoundException(`Category with ID ${id} not found`)
    return category;
  }

  async update(id: string, updateCategoryDto: UpdateCategoryDto) {
    await this.findOne(id);

    if(updateCategoryDto.parentId){
      if(updateCategoryDto.parentId === id){
        throw new BadRequestException('A category cannot be its own parent')
      }
      const parent = await this.prisma.category.findUnique({ where:{id: updateCategoryDto.parentId}})
      if(!parent) throw new NotFoundException(`Parent category with ID ${updateCategoryDto.parentId} not found`)
      const ancestorIds = await this.ancestorCategoryIds(updateCategoryDto.parentId);
      if(ancestorIds.includes(id)){
        throw new BadRequestException(
          'A category cannot be moved under one of its own descendants',
        )
      }
    };
    

     


    await this.assertMarketExists(updateCategoryDto.marketId);

    const {slug, filters, ...rest} = updateCategoryDto;
    const category = await this.prisma.category.update({
      where:{id},
      data:{
          ...rest,
          ...(slug?{slug:slugify(slug)}:{}),
          ...(filters ? {filters: filters as unknown as Prisma.InputJsonValue} : {}),
      }
    });
    await this.invalidate();
    return category;
  }

  async remove(id: string) {
    await this.findOne(id);
    const category = await this.prisma.category.delete({where:{id}});
    await this.invalidate();
    return category;
  }
}
