import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { AdminPermission, Role } from '@common/constants/roles';
import { PaginatedResult, PaginationQuery } from '@common/utils/pagination.util';
import { AuditService } from './audit.service';

@ApiTags('Audit')
@ApiBearerAuth()
@Controller('audit-logs')
@Roles(Role.ADMIN)
@RequirePermissions(AdminPermission.AUDIT_READ)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'List audit logs (Admin)' })
  async list(@Query() query: PaginationQuery): Promise<PaginatedResult<Record<string, unknown>>> {
    return this.auditService.findAll(query);
  }
}
