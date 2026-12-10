import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsString, Matches, MaxLength, MinLength } from 'class-validator';

// One contextual facet on a category listing, e.g. Dietary: Organic / Vegan.
// `key` is what products store their values under in Product.attributes.
export class CategoryFilterDto {
    @ApiProperty({ example: 'diet' })
    @IsString()
    @Matches(/^[a-z][a-z0-9_]*$/, { message: 'filter key must be lowercase letters, digits or underscores' })
    @MaxLength(32)
    key!: string;

    @ApiProperty({ example: 'Dietary' })
    @IsString()
    @MinLength(1)
    @MaxLength(40)
    label!: string;

    @ApiProperty({ example: ['Organic', 'Vegan', 'Gluten-free'] })
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(30)
    @ArrayUnique()
    @IsString({ each: true })
    @MaxLength(48, { each: true })
    options!: string[];
}
