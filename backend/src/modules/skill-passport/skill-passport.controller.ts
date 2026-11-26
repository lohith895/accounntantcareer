import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { SkillPassportService } from './skill-passport.service';

@ApiTags('Skill Passport')
@ApiBearerAuth()
@Controller('applicants')
export class SkillPassportController {
  constructor(private readonly skillPassportService: SkillPassportService) {}

  @Get('me/skill-passport')
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'Get authenticated applicant skill passport records' })
  async getMyPassport(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.skillPassportService.getMyPassport(user);
  }

  @Get(':id/skill-passport')
  @Roles(Role.HR_RECRUITER, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Read applicant skill passport (shared candidates for Employer)' })
  async getApplicantPassport(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.skillPassportService.getApplicantPassport(id, user);
  }
}
