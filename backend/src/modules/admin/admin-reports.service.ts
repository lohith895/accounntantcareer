import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PipelineStage } from 'mongoose';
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
import {
  PayoutBatch,
  PayoutBatchDocument,
} from '@modules/commissions/schemas/payout-batch.schema';
import {
  AssessmentAttempt,
  AssessmentAttemptDocument,
} from '@modules/assessments/schemas/assessment-attempt.schema';
import { AuditLog, AuditLogDocument } from '@modules/audit/schemas/audit-log.schema';

export type ReportType =
  | 'recruitment'
  | 'hr-productivity'
  | 'closure-time'
  | 'applicant-activity'
  | 'employer-activity'
  | 'assessment-results'
  | 'collections'
  | 'refunds'
  | 'commission-liability'
  | 'payouts';

export interface ReportFilter {
  from?: string;
  to?: string;
}

@Injectable()
export class AdminReportsService {
  constructor(
    @InjectModel(Vacancy.name) private readonly vacancyModel: Model<VacancyDocument>,
    @InjectModel(Application.name)
    private readonly appModel: Model<ApplicationDocument>,
    @InjectModel(CandidatePlacement.name)
    private readonly placementModel: Model<CandidatePlacementDocument>,
    @InjectModel(PaymentOrder.name)
    private readonly paymentOrderModel: Model<PaymentOrderDocument>,
    @InjectModel(HrCommission.name)
    private readonly commissionModel: Model<HrCommissionDocument>,
    @InjectModel(PayoutBatch.name)
    private readonly payoutModel: Model<PayoutBatchDocument>,
    @InjectModel(AssessmentAttempt.name)
    private readonly attemptModel: Model<AssessmentAttemptDocument>,
    @InjectModel(AuditLog.name)
    private readonly auditModel: Model<AuditLogDocument>,
  ) {}

  private dateMatch(filter: ReportFilter, field = 'createdAt'): Record<string, unknown> {
    if (!filter.from && !filter.to) return {};
    const range: Record<string, Date> = {};
    if (filter.from) range.$gte = new Date(filter.from);
    if (filter.to) range.$lte = new Date(filter.to);
    return { [field]: range };
  }

  private runAgg(
    model: Model<never>,
    pipeline: PipelineStage[],
  ): Promise<Record<string, unknown>[]> {
    return model
      .aggregate<Record<string, unknown>>(pipeline)
      .read('secondaryPreferred')
      .exec();
  }

  async getReport(
    type: string,
    filter: ReportFilter,
  ): Promise<Record<string, unknown>[]> {
    const matchStage = this.dateMatch(filter);
    const hasMatch = Object.keys(matchStage).length > 0;
    const prefix: PipelineStage[] = hasMatch ? [{ $match: matchStage }] : [];

    switch (type as ReportType) {
      case 'recruitment':
        return this.runAgg(this.appModel as unknown as Model<never>, [
          ...prefix,
          { $group: { _id: '$currentStatus', count: { $sum: 1 } } },
          { $project: { status: '$_id', count: 1, _id: 0 } },
        ]);
      case 'hr-productivity':
        return this.runAgg(this.placementModel as unknown as Model<never>, [
          ...prefix,
          {
            $group: {
              _id: { hrId: '$hrId', status: '$status' },
              count: { $sum: 1 },
            },
          },
          {
            $project: {
              hrId: '$_id.hrId',
              status: '$_id.status',
              count: 1,
              _id: 0,
            },
          },
        ]);
      case 'closure-time':
        return this.runAgg(this.placementModel as unknown as Model<never>, [
          ...prefix,
          {
            $project: {
              applicationId: 1,
              status: 1,
              daysToConfirm: {
                $divide: [
                  { $subtract: ['$dateOfJoining', '$createdAt'] },
                  86400000,
                ],
              },
              _id: 0,
            },
          },
        ]);
      case 'applicant-activity':
        return this.runAgg(this.appModel as unknown as Model<never>, [
          ...prefix,
          { $group: { _id: '$applicantId', applications: { $sum: 1 } } },
          { $project: { applicantId: '$_id', applications: 1, _id: 0 } },
        ]);
      case 'employer-activity':
        return this.runAgg(this.vacancyModel as unknown as Model<never>, [
          ...prefix,
          { $group: { _id: '$employerId', vacancies: { $sum: 1 } } },
          { $project: { employerId: '$_id', vacancies: 1, _id: 0 } },
        ]);
      case 'assessment-results':
        return this.runAgg(this.attemptModel as unknown as Model<never>, [
          ...prefix,
          {
            $group: {
              _id: '$status',
              attempts: { $sum: 1 },
              avgPercentage: { $avg: '$percentage' },
            },
          },
          { $project: { status: '$_id', attempts: 1, avgPercentage: 1, _id: 0 } },
        ]);
      case 'collections':
        return this.runAgg(this.paymentOrderModel as unknown as Model<never>, [
          { $match: { status: 'PAID', ...matchStage } },
          {
            $group: {
              _id: '$currency',
              count: { $sum: 1 },
              totalPaise: { $sum: '$amountPaise' },
            },
          },
          { $project: { currency: '$_id', count: 1, totalPaise: 1, _id: 0 } },
        ]);
      case 'refunds':
        return this.runAgg(this.paymentOrderModel as unknown as Model<never>, [
          { $match: { status: 'FAILED', ...matchStage } },
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
              totalPaise: { $sum: '$amountPaise' },
            },
          },
          { $project: { status: '$_id', count: 1, totalPaise: 1, _id: 0 } },
        ]);
      case 'commission-liability':
        return this.runAgg(this.commissionModel as unknown as Model<never>, [
          ...prefix,
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
              totalPaise: { $sum: '$amountPaise' },
            },
          },
          { $project: { status: '$_id', count: 1, totalPaise: 1, _id: 0 } },
        ]);
      case 'payouts':
        return this.runAgg(this.payoutModel as unknown as Model<never>, [
          ...prefix,
          {
            $group: {
              _id: '$status',
              batches: { $sum: 1 },
              totalPaise: { $sum: '$totalAmountPaise' },
              netPaise: { $sum: '$netAmountPaise' },
            },
          },
          {
            $project: {
              status: '$_id',
              batches: 1,
              totalPaise: 1,
              netPaise: 1,
              _id: 0,
            },
          },
        ]);
      default:
        throw new BadRequestException({
          code: 'INVALID_REPORT_TYPE',
          message: `Unsupported report type: ${type}`,
        });
    }
  }

  toCsv(rows: Record<string, unknown>[]): string {
    if (rows.length === 0) return '';
    const headers = Object.keys(rows[0]);
    const escape = (v: unknown): string => {
      const str = v === null || v === undefined ? '' : String(v);
      return `"${str.replace(/"/g, '""')}"`;
    };
    const lines = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
    ];
    return lines.join('\n');
  }

  async listAuditLogs(query: {
    action?: string;
    entityType?: string;
    userId?: string;
    from?: string;
    to?: string;
  }): Promise<{ data: Record<string, unknown>[] }> {
    const filter: Record<string, unknown> = {};
    if (query.action) filter.action = query.action;
    if (query.entityType) filter.entityType = query.entityType;
    if (query.userId) filter.userId = query.userId;
    if (query.from || query.to) {
      const range: Record<string, Date> = {};
      if (query.from) range.$gte = new Date(query.from);
      if (query.to) range.$lte = new Date(query.to);
      filter.createdAt = range;
    }

    const logs = await this.auditModel
      .find(filter)
      .read('secondaryPreferred')
      .sort({ createdAt: -1 })
      .limit(100)
      .exec();
    return { data: logs.map((l) => l.toJSON() as Record<string, unknown>) };
  }
}
