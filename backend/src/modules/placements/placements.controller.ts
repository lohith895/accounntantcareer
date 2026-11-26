import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AuthenticatedUser, Role } from '@common/constants/roles';
import { PlacementsService } from './placements.service';
import {
  DisputePlacementDto,
  ReleaseOfferDto,
  VerifyPlacementDto,
} from './dto/placement.dto';

@ApiTags('Placements & Offers')
@ApiBearerAuth()
@Controller()
export class PlacementsController {
  constructor(private readonly placementsService: PlacementsService) {}

  @Post('applications/:id/offer')
  @Roles(Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Release a formal job offer for a SELECTED application' })
  async releaseOffer(
    @Param('id') id: string,
    @Body() dto: ReleaseOfferDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.placementsService.releaseOffer(id, dto, user);
  }

  @Get('offers/me')
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'List offers for logged-in applicant' })
  async myOffers(@CurrentUser() user: AuthenticatedUser) {
    return this.placementsService.listMyOffers(user);
  }

  @Post('offers/:id/accept')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'Accept a released job offer' })
  async acceptOffer(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.placementsService.respondOffer(id, 'accept', user);
  }

  @Post('offers/:id/decline')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.APPLICANT)
  @ApiOperation({ summary: 'Decline a released job offer' })
  async declineOffer(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.placementsService.respondOffer(id, 'decline', user);
  }

  @Get('placements')
  @Roles(Role.APPLICANT, Role.EMPLOYER, Role.HR_RECRUITER, Role.ADMIN)
  @ApiOperation({ summary: 'List placements scoped to current user role' })
  async listPlacements(@CurrentUser() user: AuthenticatedUser) {
    return this.placementsService.listPlacements(user);
  }

  @Post('placements/:id/confirm-joining')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.APPLICANT, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Confirm candidate joining on or after Date of Joining' })
  async confirmJoining(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.placementsService.confirmJoining(id, user);
  }

  @Post('placements/:id/dispute')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.APPLICANT, Role.EMPLOYER, Role.HR_RECRUITER, Role.ADMIN)
  @ApiOperation({ summary: 'Raise a dispute on a placement' })
  async dispute(
    @Param('id') id: string,
    @Body() dto: DisputePlacementDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.placementsService.disputePlacement(id, dto, user);
  }

  @Post('admin/placements/:id/verify')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Verify placement after cooling period (Admin)' })
  async verify(
    @Param('id') id: string,
    @Body() dto: VerifyPlacementDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.placementsService.verifyPlacement(id, dto, user);
  }
}
