import { Controller, Get, Query, UseGuards, ParseIntPipe, DefaultValuePipe, ParseEnumPipe } from '@nestjs/common';
import { OrderStatus } from '../../generated/prisma/enums';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator'
import { Role } from '../auth/enums/role.enum'

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.Admin)
@Controller('admin')

export class AdminController {
 constructor (private readonly adminService: AdminService) {}

 @ApiOperation({ summary: 'Platform-wide statistics (admin only)' })
 @ApiResponse({ status:200, description:'Totals, order status breakdown, revenue and top vendors '})
 @ApiResponse({ status:403, description:'Admins only'})
 @Get('stats')
 getStats(){
    return this.adminService.getStats();
 }

 @ApiOperation({ summary: '30-day revenue series, review queues and the newest orders (admin only)' })
 @Get('overview')
 overview(){
    return this.adminService.overview();
 }

 @ApiOperation({ summary: 'Every order, newest first, optionally by status (admin only)' })
 @Get('orders')
 orders(
    @Query('status', new ParseEnumPipe(OrderStatus, { optional: true })) status?: OrderStatus,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1,
    @Query('limit', new DefaultValuePipe(25), ParseIntPipe) limit = 25,
 ){
    return this.adminService.orders(status, Math.max(page, 1), Math.min(Math.max(limit, 1), 100));
 }
}
