import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBooleanString, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class FindNotificationsQueryDto extends PaginationQueryDto {
    @ApiPropertyOptional({
        description: 'Set to true to return only notifications you have not read',
        example: 'true',
    })
    @IsOptional()
    @IsBooleanString()
    unreadOnly?: string;
}
