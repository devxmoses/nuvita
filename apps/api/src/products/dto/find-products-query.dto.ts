import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsEnum, IsArray, MaxLength, Matches, IsInt, Min, Max, IsBoolean, ArrayMaxSize } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Segment } from '../../../generated/prisma/enums';
import { Transform, Type } from 'class-transformer';
import { ProductKind } from '../../../generated/prisma/enums';

export const PRODUCT_SORT_FIELDS = ['createdAt', 'price', 'name', 'stock', 'ratingAvg', 'soldCount'] as const;
export type ProductSortField = (typeof PRODUCT_SORT_FIELDS)[number];

// one ?brands=X arrives as a string, two as an array - always hand on an array
function toArray({ value }: { value: unknown }) {
    return value === undefined ? value : ([] as unknown[]).concat(value);
}

// query strings carry text: only the literal "true"/"1" mean true
function toBoolean({ value }: { value: unknown }) {
    if (value === undefined || typeof value === 'boolean') return value;
    return value === 'true' || value === '1';
}

export class FindProductsQueryDto extends PaginationQueryDto {
    @ApiPropertyOptional({ description: 'Only products belonging to this vendor' })
    @IsOptional()
    @IsString()
    vendorId?: string;

    @ApiPropertyOptional({ description: 'Only products in this category' })
    @IsOptional()
    @IsString()
    categoryId?: string;

        @ApiPropertyOptional({
        enum: Segment,
        isArray: true,
        description: 'Repeat the key to widen: ?segments=PET&segments=LIVESTOCK matches either',
    })
    @IsOptional()
    // one ?segments=PET arrives as a string, two arrive as an array - normalise to an array
    @Transform(({ value }) => (value === undefined ? value : ([] as string[]).concat(value)))
    @IsArray()
    @IsEnum(Segment, { each: true })
    segments?: Segment[];

    @ApiPropertyOptional({ description: 'Only products suited to this species' })
    @IsOptional()
    @IsString()
    speciesId?: string;


    @ApiPropertyOptional({ description: 'Market slug: products in any category listed under it', example: 'livestock' })
    @IsOptional()
    @IsString()
    @MaxLength(60)
    market?: string;

    @ApiPropertyOptional({ description: 'Category slug; includes the whole subtree, like categoryId', example: 'poultry' })
    @IsOptional()
    @IsString()
    @MaxLength(80)
    category?: string;

    @ApiPropertyOptional({
        isArray: true,
        description:
            'Facet values as key:value. Values of one key widen (OR), different keys narrow (AND): ' +
            '?attrs=diet:Organic&attrs=diet:Vegan&attrs=form:Capsule',
        example: ['diet:Organic'],
    })
    @IsOptional()
    @Transform(toArray)
    @IsArray()
    @ArrayMaxSize(30)
    @Matches(/^[a-z][a-z0-9_]*:.{1,48}$/, { each: true, message: 'each attrs value must look like key:value' })
    attrs?: string[];

    @ApiPropertyOptional({ isArray: true, description: 'Repeat to widen: ?brands=Northline&brands=Greenhollow' })
    @IsOptional()
    @Transform(toArray)
    @IsArray()
    @ArrayMaxSize(30)
    @IsString({ each: true })
    brands?: string[];

    @ApiPropertyOptional({ isArray: true, description: 'Exact products, e.g. a saved list: ?ids=a&ids=b' })
    @IsOptional()
    @Transform(toArray)
    @IsArray()
    @ArrayMaxSize(100)
    @IsString({ each: true })
    ids?: string[];

    @ApiPropertyOptional({ enum: ProductKind })
    @IsOptional()
    @IsEnum(ProductKind)
    kind?: ProductKind;

    @ApiPropertyOptional({ description: 'Minimum price, minor units', example: 1000 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    minPrice?: number;

    @ApiPropertyOptional({ description: 'Maximum price, minor units', example: 5000 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    maxPrice?: number;

    @ApiPropertyOptional({ description: 'Minimum average rating', example: 4 })
    @IsOptional()
    @Type(() => Number)
    @Min(0)
    @Max(5)
    minRating?: number;

    @ApiPropertyOptional({ description: 'Only products that can be bought now' })
    @IsOptional()
    @Transform(toBoolean)
    @IsBoolean()
    inStock?: boolean;

    @ApiPropertyOptional({ description: 'Only products on offer (with a compare-at price)' })
    @IsOptional()
    @Transform(toBoolean)
    @IsBoolean()
    deals?: boolean;

    @ApiPropertyOptional({ enum: PRODUCT_SORT_FIELDS, default: 'createdAt' })
    @IsOptional()
    @IsIn(PRODUCT_SORT_FIELDS)
    sortBy: ProductSortField = 'createdAt';

    @ApiPropertyOptional({
        description: 'Free-text search across product name, brand and description',
        example: 'ginger',
    })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value))
    q?: string;

}
