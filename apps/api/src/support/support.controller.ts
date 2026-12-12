import { Body, Controller, Get, Param, Patch, Post, Query, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { SupportService } from './support.service';
import { SystemStatusService } from './system-status.service';
import { CreateTicketDto, TicketMessageDto, UpdateTicketDto } from './dto/support.dto';
import { MACROS } from './macros';

@ApiTags('support')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('support')
export class SupportController {
    constructor(
        private readonly support: SupportService,
        private readonly status: SystemStatusService,
    ) {}

    // ------------------------------------------------ customers (any signed-in user)

    @ApiOperation({ summary: 'Open a ticket, optionally about one of your orders' })
    @Post('tickets')
    create(@Request() req, @Body() dto: CreateTicketDto) {
        return this.support.create(req.user.id, dto);
    }

    @ApiOperation({ summary: 'Your tickets, most recently updated first' })
    @Get('tickets')
    mine(@Request() req) {
        return this.support.mine(req.user.id);
    }

    @ApiOperation({ summary: 'One ticket: yours (no internal notes), or any ticket for an agent' })
    @Get('tickets/:id')
    findOne(@Param('id') id: string, @Request() req) {
        return this.support.findOne(id, req.user);
    }

    @ApiOperation({ summary: 'Reply on a ticket; agents can add internal notes' })
    @Post('tickets/:id/messages')
    reply(@Param('id') id: string, @Request() req, @Body() dto: TicketMessageDto) {
        return this.support.reply(id, req.user, dto);
    }

    @ApiOperation({ summary: 'Close your own ticket' })
    @Patch('tickets/:id/close')
    close(@Param('id') id: string, @Request() req) {
        return this.support.close(id, req.user.id);
    }

    // ------------------------------------------------ agents (support or admin)

    @ApiOperation({ summary: 'The ticket queue, most urgent first (support or admin)' })
    @UseGuards(RolesGuard)
    @Roles(Role.Support, Role.Admin)
    @Get('queue')
    queue(@Request() req, @Query('status') status?: string, @Query('priority') priority?: string, @Query('assignee') assignee?: string, @Query('q') q?: string) {
        return this.support.queue({ status, priority, assignee, q }, req.user.id);
    }

    @ApiOperation({ summary: 'Change status, priority, assignee or escalation (support or admin)' })
    @UseGuards(RolesGuard)
    @Roles(Role.Support, Role.Admin)
    @Patch('tickets/:id')
    update(@Param('id') id: string, @Body() dto: UpdateTicketDto) {
        return this.support.update(id, dto);
    }

    @ApiOperation({ summary: 'Queue health: open by status and priority, SLA breaches, 30-day response times' })
    @UseGuards(RolesGuard)
    @Roles(Role.Support, Role.Admin)
    @Get('stats')
    stats() {
        return this.support.stats();
    }

    @ApiOperation({ summary: 'People tickets can be assigned to' })
    @UseGuards(RolesGuard)
    @Roles(Role.Support, Role.Admin)
    @Get('agents')
    agents() {
        return this.support.agents();
    }

    @ApiOperation({ summary: 'Canned replies' })
    @UseGuards(RolesGuard)
    @Roles(Role.Support, Role.Admin)
    @Get('macros')
    macros() {
        return MACROS;
    }

    @ApiOperation({ summary: 'Find customers by email or name' })
    @UseGuards(RolesGuard)
    @Roles(Role.Support, Role.Admin)
    @Get('customers')
    searchCustomers(@Query('q') q = '') {
        return this.support.searchCustomers(q);
    }

    @ApiOperation({ summary: 'Customer 360: account, addresses, orders, tickets, notifications, sessions' })
    @UseGuards(RolesGuard)
    @Roles(Role.Support, Role.Admin)
    @Get('customers/:id')
    customer(@Param('id') id: string) {
        return this.support.customer(id);
    }

    @ApiOperation({ summary: 'An order by the reference the customer quotes (NV-1A2B3C) or its id' })
    @UseGuards(RolesGuard)
    @Roles(Role.Support, Role.Admin)
    @Get('orders/:reference')
    order(@Param('reference') reference: string) {
        return this.support.order(reference);
    }

    @ApiOperation({ summary: 'System status: database, queues, storage, payments' })
    @UseGuards(RolesGuard)
    @Roles(Role.Support, Role.Admin)
    @Get('status')
    systemStatus() {
        return this.status.status();
    }
}
