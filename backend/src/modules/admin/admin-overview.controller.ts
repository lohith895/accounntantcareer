import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { Role } from '@common/constants/roles';
import { AdminOverviewService } from './admin-overview.service';

@ApiTags('Admin Overview')
@ApiBearerAuth()
@Controller('admin')
@Roles(Role.ADMIN)
export class AdminOverviewController {
  constructor(private readonly overviewService: AdminOverviewService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get Admin platform overview metrics & pending queues' })
  async getOverview(): Promise<Record<string, unknown>> {
    return this.overviewService.getOverview();
  }
}
