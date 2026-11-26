import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { RequirePermissions } from '@common/decorators/permissions.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { PaginatedResult, PaginationQuery } from '@common/utils/pagination.util';
import { assertObjectAccess } from '@common/policies/policy.helper';
import { UsersService } from './users.service';

@ApiTags('Admin Users')
@ApiBearerAuth()
@Controller('admin')
@Roles(Role.ADMIN)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('users')
  @RequirePermissions(AdminPermission.USERS_MANAGE)
  @ApiOperation({ summary: 'List users (Admin with users.manage)' })
  async listUsers(
    @Query() query: PaginationQuery,
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    return this.usersService.listUsers(query);
  }

  @Get('hr-profiles/:id')
  @RequirePermissions(AdminPermission.USERS_MANAGE)
  @ApiOperation({ summary: 'View HR profile with masked/unmasked financial PII' })
  async getHrProfile(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const canReadUnmasked =
      user.permissions.includes('*') ||
      user.permissions.includes(AdminPermission.FINANCE_APPROVE);
    const profile = await this.usersService.getHrProfileForViewer(id, canReadUnmasked);
    assertObjectAccess(profile !== null, 'HR Profile');
    return profile as Record<string, unknown>;
  }
}
