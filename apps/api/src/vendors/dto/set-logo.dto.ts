import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class SetLogoDto {
    @ApiProperty({ example: 'vendors/clx.../5f0c6c1e-....webp', description: 'The key returned by the presign step, after the upload' })
    @IsString()
    @MaxLength(300)
    key!: string;
}
