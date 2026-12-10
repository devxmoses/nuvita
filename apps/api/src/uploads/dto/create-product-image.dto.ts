import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateProductImageDto {
    @ApiProperty({
        example: 'products/clx.../3f1c....webp',
        description: 'The key returned by the presign call, after a successful upload',
    })
    @IsString()
    @MaxLength(300)
    key!: string;

    @ApiPropertyOptional({ example: 'A 25kg sack of layer feed', description: 'Alt text' })
    @IsOptional()
    @IsString()
    @MaxLength(160)
    alt?: string;

    @ApiPropertyOptional({ example: 0, description: 'Sort order; lowest first' })
    @IsOptional()
    @IsInt()
    @Min(0)
    position?: number;
}
