import { IsOptional, IsString, IsUrl, Matches, MaxLength, MinLength } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateVendorDto {
    @ApiProperty({ example: 'Green Valley Nutrition', minLength: 2 })
    @IsString()
    @MinLength(2)
    name!: string

    @ApiPropertyOptional({ example: 'Family-run supplier of wholefoods and animal nutrition since 1998' })
    @IsOptional()
    @IsString()
    description?:string

    @ApiPropertyOptional({ example: 'green-valley-nutrition', description: 'Auto-derived from name if omitted' })
    @IsOptional()
    @IsString()
    @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/,{
        message:'slug must contain only lowercase letters, numbers, and hyphens'
    })
    slug?:string;

    @ApiPropertyOptional({ example: 'Feed mill direct: rations, minerals and poultry supplies.' })
    @IsOptional()
    @IsString()
    @MaxLength(140)
    tagline?: string;

    @ApiPropertyOptional({ example: 'Fresno, CA' })
    @IsOptional()
    @IsString()
    @MaxLength(80)
    city?: string;

    @ApiPropertyOptional({ example: 'https://images.unsplash.com/photo-1570042225831-d98fa7577f1e' })
    @IsOptional()
    @IsUrl({ require_tld: false })
    coverImageUrl?: string;

    @ApiPropertyOptional({ example: '#7a5a12', description: 'Accent colour for the storefront, as #rrggbb' })
    @IsOptional()
    @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'brandColor must be a #rrggbb colour' })
    brandColor?: string;
}
