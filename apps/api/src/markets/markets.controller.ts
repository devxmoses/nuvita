import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { MarketsService } from './markets.service';
import { CreateMarketDto } from './dto/create-market.dto';
import { UpdateMarketDto } from './dto/update-market.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';

@ApiTags('markets')
@Controller('markets')
export class MarketsController {
    constructor(private readonly markets: MarketsService) {}

    @ApiOperation({ summary: 'The storefront navigation: markets, their categories and subcategories' })
    @Get()
    navigation() {
        return this.markets.navigation();
    }

    @ApiOperation({ summary: 'One market with its categories' })
    @ApiResponse({ status: 404, description: 'No market with that slug' })
    @Get(':slug')
    findBySlug(@Param('slug') slug: string) {
        return this.markets.findBySlug(slug);
    }

    @ApiBearerAuth()
    @ApiOperation({ summary: 'Create a market (admin only)' })
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.Admin)
    @Post()
    create(@Body() dto: CreateMarketDto) {
        return this.markets.create(dto);
    }

    @ApiBearerAuth()
    @ApiOperation({ summary: 'Update a market (admin only)' })
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.Admin)
    @Patch(':id')
    update(@Param('id') id: string, @Body() dto: UpdateMarketDto) {
        return this.markets.update(id, dto);
    }

    @ApiBearerAuth()
    @ApiOperation({ summary: 'Delete a market; its categories are kept and detached (admin only)' })
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(Role.Admin)
    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.markets.remove(id);
    }
}
