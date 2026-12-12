import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { EscalationTeam, TicketCategory, TicketImpact, TicketPriority, TicketStatus } from '../../../generated/prisma/enums';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateTicketDto {
    @ApiProperty({ example: 'Ridgeway part of my order has not moved' })
    @Transform(trim)
    @IsString()
    @MinLength(4)
    @MaxLength(140)
    subject!: string;

    @ApiProperty({ enum: TicketCategory })
    @IsEnum(TicketCategory)
    category!: TicketCategory;

    @ApiProperty({ enum: TicketImpact, description: 'BLOCKED: cannot continue · DEGRADED: works badly · QUESTION: just asking' })
    @IsEnum(TicketImpact)
    impact!: TicketImpact;

    @ApiProperty({ example: 'It said shipped three days ago and the tracking has not changed.' })
    @Transform(trim)
    @IsString()
    @MinLength(10)
    @MaxLength(5000)
    body!: string;

    @ApiPropertyOptional({ description: 'One of your own orders' })
    @IsOptional()
    @IsString()
    orderId?: string;

    @ApiPropertyOptional({ description: 'The support reference shown on an error page' })
    @IsOptional()
    @IsString()
    @MaxLength(64)
    requestId?: string;
}

export class TicketMessageDto {
    @ApiProperty()
    @Transform(trim)
    @IsString()
    @MinLength(1)
    @MaxLength(5000)
    body!: string;

    @ApiPropertyOptional({ description: 'Agents only: a note the customer never sees' })
    @IsOptional()
    @IsBoolean()
    internal?: boolean;
}

export class UpdateTicketDto {
    @ApiPropertyOptional({ enum: TicketStatus })
    @IsOptional()
    @IsEnum(TicketStatus)
    status?: TicketStatus;

    @ApiPropertyOptional({ enum: TicketPriority })
    @IsOptional()
    @IsEnum(TicketPriority)
    priority?: TicketPriority;

    @ApiPropertyOptional({ description: 'An agent user id; null unassigns', nullable: true })
    @IsOptional()
    @IsString()
    assigneeId?: string | null;

    @ApiPropertyOptional({ enum: EscalationTeam, nullable: true })
    @IsOptional()
    @IsEnum(EscalationTeam)
    escalatedTo?: EscalationTeam | null;
}
