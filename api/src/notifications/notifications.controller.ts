import { Controller, Get, Param, Patch, Query, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FindNotificationsQueryDto } from './dto/find-notifications-query.dto';

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @ApiOperation({ summary: 'Your notifications, newest first' })
  @ApiResponse({ status: 200, description: 'A page of notifications' })
  @Get()
  findAll(@Request() req, @Query() query: FindNotificationsQueryDto) {
    return this.notificationsService.findAllForUser(req.user.id, query);
  }

  // before ':id/read' is irrelevant here, but 'unread-count' must precede any
  // parameter route added later - keeping literals first is the habit
  @ApiOperation({ summary: 'How many notifications you have not read' })
  @Get('unread-count')
  async unreadCount(@Request() req) {
    return { unread: await this.notificationsService.unreadCount(req.user.id) };
  }

  @ApiOperation({ summary: 'Mark every notification read' })
  @Patch('read-all')
  markAllRead(@Request() req) {
    return this.notificationsService.markAllRead(req.user.id);
  }

  @ApiOperation({ summary: 'Mark one notification read' })
  @ApiParam({ name: 'id' })
  @ApiResponse({ status: 404, description: 'Not found, or not yours' })
  @Patch(':id/read')
  markRead(@Request() req, @Param('id') id: string) {
    return this.notificationsService.markRead(req.user.id, id);
  }
}
