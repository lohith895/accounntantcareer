import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsString } from 'class-validator';
import { Response } from 'express';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { SettingsService } from '@modules/settings/settings.service';
import { AdminReportsService } from './admin-reports.service';

export class UpdateSettingDto {
  @ApiProperty({ example: 'true' })
  @IsString()
  value!: string;
}

@ApiTags('Admin Reports & Governance')
@ApiBearerAuth()
@Controller('admin')
@Roles(Role.ADMIN)
export class AdminReportsController {
  constructor(
    private readonly reportsService: AdminReportsService,
    private readonly settingsService: SettingsService,
  ) {}

  @Get('reports/:type')
  @ApiOperation({ summary: 'Run Admin aggregation report (JSON or CSV)' })
  async getReport(
    @Param('type') type: string,
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Query('format') format: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rows = await this.reportsService.getReport(type, { from, to });
    if (format === 'csv') {
      const csv = this.reportsService.toCsv(rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${type}-report.csv"`,
      );
      return csv;
    }
    return { type, data: rows };
  }

  @Get('audit-logs')
  @RequirePermissions(AdminPermission.AUDIT_READ)
  @ApiOperation({ summary: 'Query Admin audit logs' })
  async listAuditLogs(
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('userId') userId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reportsService.listAuditLogs({
      action,
      entityType,
      userId,
      from,
      to,
    });
  }

  @Get('settings/:key')
  @ApiOperation({ summary: 'Get a single system setting by key' })
  async getSetting(@Param('key') key: string) {
    const value = await this.settingsService.getValue(key);
    return { key, value };
  }

  @Put('settings/:key')
  @RequirePermissions(AdminPermission.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Update a system setting (settings.write, audited)' })
  async updateSetting(
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.settingsService.updateSetting(key, dto.value, undefined, user);
  }
}
