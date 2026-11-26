import { Body, Controller, Delete, Get, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { RequestWithId } from '@common/middleware/request-id.middleware';
import { CalendarService } from './calendar.service';
import { CreateHolidayDto } from './dto/holiday.dto';

@ApiTags('Admin Calendar')
@ApiBearerAuth()
@Controller('admin/holidays')
@Roles(Role.ADMIN)
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Get()
  @ApiOperation({ summary: 'List platform holidays (Admin)' })
  async list(): Promise<{ data: Record<string, unknown>[] }> {
    return this.calendarService.listHolidays();
  }

  @Post()
  @RequirePermissions(AdminPermission.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Add a holiday (Admin with settings.write)' })
  async create(
    @Body() dto: CreateHolidayDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.calendarService.createHoliday(dto, user, req.ip, req.requestId);
  }

  @Delete(':id')
  @RequirePermissions(AdminPermission.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Remove a holiday (Admin with settings.write)' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<{ deleted: true }> {
    return this.calendarService.deleteHoliday(id, user, req.ip, req.requestId);
  }
}
