import { Body, Controller, Module, Post } from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';
import { Model, Types } from 'mongoose';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AuthenticatedUser } from '@common/constants/roles';
import {
  StepwayReferral,
  StepwayReferralDocument,
  StepwayReferralSchema,
} from './schemas/stepway-referral.schema';

export class CreateStepwayReferralDto {
  @ApiProperty({ example: 'GST_TDS_MASTERY' })
  @IsString()
  @MinLength(2)
  track!: string;

  @ApiPropertyOptional({ example: 'Interested in weekend batch' })
  @IsOptional()
  @IsString()
  notes?: string;
}

@ApiTags('Referrals')
@ApiBearerAuth()
@Controller('referrals')
export class ReferralsController {
  constructor(
    @InjectModel(StepwayReferral.name)
    private readonly referralModel: Model<StepwayReferralDocument>,
  ) {}

  @Post('stepway')
  @ApiOperation({ summary: 'Record a Stepway upskilling referral (record-only)' })
  async recordStepway(
    @Body() dto: CreateStepwayReferralDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const doc = await this.referralModel.create({
      userId: new Types.ObjectId(user.userId),
      track: dto.track,
      notes: dto.notes ?? null,
    });
    return doc.toJSON() as Record<string, unknown>;
  }
}

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: StepwayReferral.name, schema: StepwayReferralSchema },
    ]),
  ],
  controllers: [ReferralsController],
})
export class ReferralsModule {}
