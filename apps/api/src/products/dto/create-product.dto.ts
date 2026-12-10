import {Matches, Min, IsBoolean, IsInt, IsOptional, IsString, MinLength,
    IsArray, ArrayMinSize, ArrayUnique, IsEnum, IsObject, MaxLength, ArrayMaxSize } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductKind, Segment } from '../../../generated/prisma/enums';

export class CreateProductDto {
    @ApiProperty({example: 'Cold Pressed Ginger Shot 250ml', minLength:2})
    @IsString()
    @MinLength(2)
    name!:string

    @ApiPropertyOptional({ example: 'High protein blend formulated for laying hens'})
    @IsOptional()
    @IsString()
    description?:string

    @ApiProperty({ example: 4999, description:'Price in minor units'})
    @IsInt()
    @Min(0)
    price!:number

    @ApiPropertyOptional({ example: 100, default: 0 })
    @IsOptional()
    @IsInt()
    @Min(0)
    stock?: number

    @ApiPropertyOptional({ example: true, default: true })
    @IsOptional()
    @IsBoolean()
    isActive?:boolean

    @ApiProperty({ example: 'clx1a2b3c4d5e6f7g8h9i0j1', description: 'ID of the vendor you own' })
    @IsString()
    vendorId!:string;

    @ApiPropertyOptional({ example: 'cold-pressed-ginger-shot-250ml', description: 'Auto-derived from name if omitted' })
    @IsOptional()
    @IsString()
    @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/,{
        message:'slug must contain only lowercase letters, numbers, and hyphens'
    })
    slug?:string

    @ApiPropertyOptional({ example: 'clx9z8y7x6w5v4u3t2s1r0q9' })
    @IsOptional()
    @IsString()
    categoryId?:string;

    @ApiProperty({
        enum: Segment,
        isArray: true,
        example: [Segment.PET, Segment.LIVESTOCK],
        description: 'Who the product is for. At least one, or no filter can reach it.',
    })
    @IsArray()
    @ArrayMinSize(1)
    @ArrayUnique()
    @IsEnum(Segment, { each: true })
    segments!: Segment[];

    @ApiPropertyOptional({
        isArray: true,
        example: ['clxdog000000000000000000', 'clxcat000000000000000000'],
        description: 'Optional species this product suits. Omit for species-agnostic items.',
    })
    @IsOptional()
    @IsArray()
    @ArrayUnique()
    @IsString({ each: true })
    speciesIds?: string[];

    @ApiPropertyOptional({ example: 'Northline' })
    @IsOptional()
    @IsString()
    @MaxLength(60)
    brand?: string;

    @ApiPropertyOptional({ example: 5999, description: 'Previous price in minor units, shown struck through while on offer' })
    @IsOptional()
    @IsInt()
    @Min(0)
    compareAtPrice?: number;

    @ApiPropertyOptional({ example: 'bag', description: 'What one unit is' })
    @IsOptional()
    @IsString()
    @MaxLength(40)
    unit?: string;

    @ApiPropertyOptional({ enum: ProductKind, default: ProductKind.GENERAL, description: 'Which product-page template to render' })
    @IsOptional()
    @IsEnum(ProductKind)
    kind?: ProductKind;

    @ApiPropertyOptional({ example: ['Organic', 'Bestseller'] })
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(6)
    @IsString({ each: true })
    @MaxLength(24, { each: true })
    badges?: string[];

    @ApiPropertyOptional({
        example: { diet: ['Organic', 'Vegan'] },
        description: 'Facet values keyed like the category filters. Each value is a list of strings.',
    })
    @IsOptional()
    @IsObject()
    attributes?: Record<string, string[]>;

    @ApiPropertyOptional({
        example: { specs: { Weight: '900 g' }, ingredients: 'Wheat flour, water, salt.' },
        description: 'Kind-specific product page sections. See ProductDetails.',
    })
    @IsOptional()
    @IsObject()
    details?: Record<string, unknown>;

    @ApiPropertyOptional({ example: false, description: 'Prescription-only veterinary product' })
    @IsOptional()
    @IsBoolean()
    requiresPrescription?: boolean;

    @ApiPropertyOptional({ example: false, description: 'Must ship refrigerated' })
    @IsOptional()
    @IsBoolean()
    coldChain?: boolean;
}
