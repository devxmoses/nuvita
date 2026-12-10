import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, IsUrl, Matches, MaxLength, Min, MinLength } from 'class-validator';

export class CreateMarketDto {
    @ApiProperty({ example: 'Livestock & Farm', minLength: 2 })
    @IsString()
    @MinLength(2)
    @MaxLength(60)
    name!: string;

    @ApiPropertyOptional({ example: 'livestock', description: 'Auto-derived from name if omitted' })
    @IsOptional()
    @IsString()
    @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message: 'slug must contain only lowercase letters, numbers, and hyphens',
    })
    slug?: string;

    @ApiPropertyOptional({ example: 'Farm', description: 'Shorter label for tight spaces, such as the search scope' })
    @IsOptional()
    @IsString()
    @MaxLength(24)
    shortName?: string;

    @ApiPropertyOptional({ example: 'Feed, animal health, poultry, fishery and inputs for working farms.' })
    @IsOptional()
    @IsString()
    @MaxLength(240)
    blurb?: string;

    @ApiPropertyOptional({ example: 'https://images.unsplash.com/photo-1500595046743-cd271d694d30' })
    @IsOptional()
    @IsUrl({ require_tld: false })
    imageUrl?: string;

    @ApiPropertyOptional({ example: 'barn', description: 'An icon name from the web app icon set' })
    @IsOptional()
    @IsString()
    @MaxLength(32)
    icon?: string;

    @ApiPropertyOptional({ example: 2, description: 'Order in the navigation, lowest first' })
    @IsOptional()
    @IsInt()
    @Min(0)
    position?: number;
}
