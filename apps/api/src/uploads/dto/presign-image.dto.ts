import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, Max, Min } from 'class-validator';

export class PresignImageDto {
    @ApiProperty({
        example: 'image/webp',
        enum: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
        description: 'SVG is not accepted - it can carry script.',
    })
    @IsIn(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
    mimeType!: string;

    @ApiProperty({ example: 184320, description: 'Exact byte length, pinned into the signature' })
    @IsInt()
    @Min(1)
    @Max(5 * 1024 * 1024)
    bytes!: number;
}
