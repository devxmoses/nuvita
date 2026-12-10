import { Controller, ParseBoolPipe, Post, Query, UseGuards, DefaultValuePipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { StorageCleanupService } from './storage-cleanup.service';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.Admin)
@Controller('admin/storage')
export class StorageCleanupController {
    constructor(private readonly cleanup: StorageCleanupService) {}

    @ApiOperation({ summary: 'Run the orphaned-object sweep now; dryRun=true only reports (admin only)' })
    @ApiQuery({ name: 'dryRun', required: false, example: true })
    @Post('cleanup')
    run(@Query('dryRun', new DefaultValuePipe(true), ParseBoolPipe) dryRun: boolean) {
        return this.cleanup.run(dryRun);
    }
}
