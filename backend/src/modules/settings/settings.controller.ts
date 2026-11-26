import { Body, Controller, Get, Param, Patch, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { RequestWithId } from '@common/middleware/request-id.middleware';
import { SettingsService } from './settings.service';
import { UpdateSettingDto } from './dto/update-setting.dto';

@ApiTags('Settings')
@ApiBearerAuth()
@Controller('settings')
@Roles(Role.ADMIN)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @ApiOperation({ summary: 'List all system settings (Admin)' })
  async list(): Promise<{ data: Record<string, unknown>[] }> {
    const data = await this.settingsService.getAll();
    return { data };
  }

  @Patch(':key')
  @RequirePermissions(AdminPermission.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Update a system setting (Admin with settings.write)' })
  async update(
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ): Promise<Record<string, unknown>> {
    return this.settingsService.updateSetting(
      key,
      dto.value,
      dto.description,
      user,
      req.ip,
      req.requestId,
    );
  }
}
