import { Body, Controller, Get, Param, Patch, Post, Query, Request, UseGuards } from '@nestjs/common';
import { IsNumber, IsOptional, Max, Min } from 'class-validator';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { VendorOwnerOrAdminGuard } from '../vendors/guards/vendor-owner-or-admin.guard';
import { PayoutsService } from './payouts.service';

const parseDate = (value?: string) => {
    if (!value) return undefined;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
};

class CommissionDto {
    // null clears the override, falling back to PLATFORM_COMMISSION_RATE
    @IsOptional()
    @IsNumber()
    @Min(0)
    @Max(0.5)
    rate!: number | null;
}

@ApiTags('payouts')
@ApiBearerAuth()
@Controller()
export class PayoutsController {
    constructor(private readonly payouts: PayoutsService) {}

    @ApiOperation({ summary: 'Connect status and commission rate for a vendor (owner or admin)' })
    @UseGuards(JwtAuthGuard, VendorOwnerOrAdminGuard)
    @Get('vendors/:id/payouts/account')
    account(@Param('id') id: string) {
        return this.payouts.account(id);
    }

    @ApiOperation({ summary: 'A one-time Stripe Connect onboarding link (owner or admin)' })
    @UseGuards(JwtAuthGuard, VendorOwnerOrAdminGuard)
    @Post('vendors/:id/payouts/onboarding')
    onboarding(@Param('id') id: string, @Request() req) {
        return this.payouts.onboardingLink(id, req.user.email);
    }

    @ApiOperation({ summary: 'Statement: settled vendor orders with commission and payout (owner or admin)' })
    @ApiQuery({ name: 'from', required: false, example: '2026-11-01' })
    @ApiQuery({ name: 'to', required: false, example: '2026-11-30' })
    @UseGuards(JwtAuthGuard, VendorOwnerOrAdminGuard)
    @Get('vendors/:id/statements')
    statement(@Param('id') id: string, @Query('from') from?: string, @Query('to') to?: string) {
        return this.payouts.statement(id, parseDate(from), parseDate(to));
    }

    @ApiOperation({ summary: 'Commission earned and payouts by status (admin only)' })
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.Admin)
    @Get('admin/payouts')
    summary() {
        return this.payouts.platformSummary();
    }

    @ApiOperation({ summary: "Re-queue a vendor's pending and failed payouts (admin only)" })
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.Admin)
    @Post('admin/vendors/:id/payouts/retry')
    retry(@Param('id') id: string) {
        return this.payouts.releaseFor(id, true);
    }

    @ApiOperation({ summary: "Set a vendor's commission rate, 0 to 0.5; null for the platform default (admin only)" })
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.Admin)
    @Patch('admin/vendors/:id/commission')
    setCommission(@Param('id') id: string, @Body() dto: CommissionDto) {
        return this.payouts.setCommission(id, dto.rate ?? null);
    }
}
