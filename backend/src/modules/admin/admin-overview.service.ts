import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { SettingsService } from '@modules/settings/settings.service';
import { User, UserDocument } from '@modules/users/schemas/user.schema';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from '@modules/users/schemas/applicant-profile.schema';
import { Employer, EmployerDocument } from '@modules/users/schemas/employer.schema';
import { HrProfile, HrProfileDocument } from '@modules/users/schemas/hr-profile.schema';
import { Vacancy, VacancyDocument } from '@modules/vacancies/schemas/vacancy.schema';
import {
  Application,
  ApplicationDocument,
} from '@modules/applications/schemas/application.schema';
import {
  CandidatePlacement,
  CandidatePlacementDocument,
} from '@modules/placements/schemas/candidate-placement.schema';
import {
  PaymentOrder,
  PaymentOrderDocument,
} from '@modules/payments/schemas/payment-order.schema';
import {
  HrCommission,
  HrCommissionDocument,
} from '@modules/commissions/schemas/hr-commission.schema';

interface AggregateCount {
  _id: string;
  count: number;
}

interface SumResult {
  _id: null;
  totalPaise: number;
}

@Injectable()
export class AdminOverviewService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(ApplicantProfile.name)
    private readonly applicantModel: Model<ApplicantProfileDocument>,
    @InjectModel(Employer.name) private readonly employerModel: Model<EmployerDocument>,
    @InjectModel(HrProfile.name) private readonly hrModel: Model<HrProfileDocument>,
    @InjectModel(Vacancy.name) private readonly vacancyModel: Model<VacancyDocument>,
    @InjectModel(Application.name)
    private readonly appModel: Model<ApplicationDocument>,
    @InjectModel(CandidatePlacement.name)
    private readonly placementModel: Model<CandidatePlacementDocument>,
    @InjectModel(PaymentOrder.name)
    private readonly paymentOrderModel: Model<PaymentOrderDocument>,
    @InjectModel(HrCommission.name)
    private readonly commissionModel: Model<HrCommissionDocument>,
    private readonly settingsService: SettingsService,
  ) {}

  async getOverview(): Promise<Record<string, unknown>> {
    const [
      totalUsers,
      totalApplicants,
      totalEmployers,
      totalHRs,
      totalVacancies,
      totalApplications,
      totalPlacements,
      pendingHRs,
      pendingVacancies,
      systemConfigs,
      employerAgg,
      hrAgg,
      vacancyAgg,
      revenueAgg,
      liabilityAgg,
      paidCommAgg,
      recentCommissions,
    ] = await Promise.all([
      this.userModel.countDocuments().exec(),
      this.applicantModel.countDocuments().exec(),
      this.employerModel.countDocuments().exec(),
      this.hrModel.countDocuments().exec(),
      this.vacancyModel.countDocuments().exec(),
      this.appModel.countDocuments().exec(),
      this.placementModel.countDocuments({ status: { $ne: 'CANDIDATE_DROPOUT' } }).exec(),
      this.hrModel.find({ approvalStatus: 'PENDING' }).sort({ createdAt: -1 }).exec(),
      this.vacancyModel
        .find({ status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'] } })
        .sort({ createdAt: -1 })
        .exec(),
      this.settingsService.getAll(),
      this.employerModel
        .aggregate<AggregateCount>([
          { $group: { _id: '$verificationStatus', count: { $sum: 1 } } },
        ])
        .exec(),
      this.hrModel
        .aggregate<AggregateCount>([
          { $group: { _id: '$approvalStatus', count: { $sum: 1 } } },
        ])
        .exec(),
      this.vacancyModel
        .aggregate<AggregateCount>([
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ])
        .exec(),
      this.paymentOrderModel
        .aggregate<SumResult>([
          { $match: { status: 'PAID' } },
          { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
        ])
        .exec(),
      this.commissionModel
        .aggregate<SumResult>([
          { $match: { status: { $in: ['CALCULATED', 'PENDING_VERIFICATION', 'APPROVED'] } } },
          { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
        ])
        .exec(),
      this.commissionModel
        .aggregate<SumResult>([
          { $match: { status: 'PAID' } },
          { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
        ])
        .exec(),
      this.commissionModel.find().sort({ createdAt: -1 }).limit(20).exec(),
    ]);

    const toRecord = (items: AggregateCount[]): Record<string, number> =>
      Object.fromEntries(items.map((item) => [item._id, item.count]));

    const applicantRevenue = Math.round((revenueAgg[0]?.totalPaise ?? 0) / 100);
    const totalCommissionLiability = Math.round(
      (liabilityAgg[0]?.totalPaise ?? 0) / 100,
    );
    const paidCommissions = Math.round((paidCommAgg[0]?.totalPaise ?? 0) / 100);

    return {
      success: true,
      metrics: {
        totalUsers,
        totalApplicants,
        totalEmployers,
        totalHRs,
        totalVacancies,
        totalApplications,
        totalPlacements,
        employersByVerification: toRecord(employerAgg),
        hrsByApprovalStatus: toRecord(hrAgg),
        vacanciesByStatus: toRecord(vacancyAgg),
        financials: {
          applicantRevenue,
          totalCommissionLiability,
          paidCommissions,
          netDeficitSurplus:
            applicantRevenue - (totalCommissionLiability + paidCommissions),
        },
      },
      pendingHRs: pendingHRs.map((hr) => hr.toJSON() as Record<string, unknown>),
      pendingVacancies: pendingVacancies.map((v) => v.toJSON() as Record<string, unknown>),
      commissions: recentCommissions.map((c) => c.toJSON() as Record<string, unknown>),
      systemConfigs,
    };
  }
}
