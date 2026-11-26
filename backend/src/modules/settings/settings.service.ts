import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '@common/constants/redis';
import { AuditService } from '@modules/audit/audit.service';
import { AuthenticatedUser } from '@common/constants/roles';
import { SystemSetting, SystemSettingDocument } from './schemas/system-setting.schema';

export interface DefaultSettingEntry {
  key: string;
  value: string;
  description: string;
}

export const DEFAULT_SYSTEM_SETTINGS: readonly DefaultSettingEntry[] = [
  {
    key: 'APPLICANT_FEE_INR',
    value: '299',
    description: 'One-time platform fee for unlimited job applications',
  },
  {
    key: 'ENTITLEMENT_VALIDITY_DAYS',
    value: '180',
    description: 'Validity in days for applicant entitlement',
  },
  {
    key: 'PAYMENTS_LIVE',
    value: 'false',
    description: 'Whether live Razorpay keys are permitted',
  },
  {
    key: 'HR_COMMISSION_DEFAULT_INR',
    value: '500',
    description: 'Default commission paid to HR on verified placement',
  },
  {
    key: 'COOLING_PERIOD_DAYS',
    value: '7',
    description: 'Days required after joining before commission payout',
  },
  {
    key: 'COMMISSION_FUNDING_SOURCE',
    value: 'PLATFORM_SUBSIDY',
    description: 'Funding source: PLATFORM_SUBSIDY | APPLICANT_POOL | EMPLOYER_FEE',
  },
  {
    key: 'HR_MAX_ACTIVE_VACANCIES',
    value: '5',
    description: 'Max concurrent active vacancies an HR can hold',
  },
  {
    key: 'HR_ROLLING_COOLDOWN_HOURS',
    value: '24',
    description: 'Hours before HR can accept another vacancy',
  },
  {
    key: 'FAIR_QUEUE_OFFER_WORKING_HOURS',
    value: '6',
    description: 'Working hours before an exclusive fair-queue offer expires',
  },
  {
    key: 'UNCLAIMED_CHECK_HOURS',
    value: '48',
    description: 'Hours after publish before unclaimed vacancy enters fair queue',
  },
  { key: 'FQ_WEIGHT_L', value: '0.25', description: 'Fair-queue weight: Load' },
  { key: 'FQ_WEIGHT_AV', value: '0.10', description: 'Fair-queue weight: Availability' },
  { key: 'FQ_WEIGHT_RA', value: '0.10', description: 'Fair-queue weight: Rating' },
  { key: 'FQ_WEIGHT_SC', value: '0.10', description: 'Fair-queue weight: Screening' },
  { key: 'FQ_WEIGHT_T', value: '0.15', description: 'Fair-queue weight: Turnaround' },
  { key: 'FQ_WEIGHT_F', value: '0.10', description: 'Fair-queue weight: Feedback' },
  { key: 'FQ_WEIGHT_C', value: '0.10', description: 'Fair-queue weight: Completion' },
  { key: 'FQ_WEIGHT_Q', value: '0.10', description: 'Fair-queue weight: Quality' },
  { key: 'OLLAMA_MODEL', value: 'qwen3:4b', description: 'Default Ollama model tag' },
  { key: 'AI_FALLBACK_PROVIDERS', value: '[]', description: 'JSON array of enabled fallback AI providers (e.g. ["groq","cloudflare"])' },
  { key: 'AI_PROVIDER_ORDER', value: 'ollama', description: 'Comma-separated AI provider order' },
  { key: 'SKILL_REUSE_MONTHS', value: '6', description: 'Months a verified skill passport record can be reused' },
  { key: 'RECORDING_RETENTION_DAYS', value: '180', description: 'Days interview recordings are retained in S3' },
  { key: 'COMMISSIONS_LIVE', value: 'false', description: 'Whether HR commission approvals and payouts are live' },
  { key: 'TDS_RATE_PERCENT', value: '10', description: 'TDS percentage deducted on HR commission payouts' },
];

const CACHE_PREFIX = 'sys_setting:';
const CACHE_TTL_SECONDS = 300;

@Injectable()
export class SettingsService {
  constructor(
    @InjectModel(SystemSetting.name)
    private readonly settingModel: Model<SystemSettingDocument>,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly auditService: AuditService,
  ) {}

  async seedDefaults(): Promise<void> {
    for (const entry of DEFAULT_SYSTEM_SETTINGS) {
      await this.settingModel.updateOne(
        { key: entry.key },
        {
          $setOnInsert: {
            key: entry.key,
            value: entry.value,
            description: entry.description,
          },
        },
        { upsert: true },
      );
    }
  }

  async getAll(): Promise<Record<string, unknown>[]> {
    const docs = await this.settingModel.find().sort({ key: 1 }).exec();
    return docs.map((d) => d.toJSON() as Record<string, unknown>);
  }

  async getValue(key: string): Promise<string | null> {
    const cacheKey = `${CACHE_PREFIX}${key}`;
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached !== null) {
        return cached;
      }
    } catch {
      // Fallback to Mongo if Redis read fails
    }

    const doc = await this.settingModel.findOne({ key }).exec();
    if (!doc) return null;

    try {
      await this.redis.set(cacheKey, doc.value, 'EX', CACHE_TTL_SECONDS);
    } catch {
      // Ignore cache write errors
    }
    return doc.value;
  }

  async getNumber(key: string, fallback: number): Promise<number> {
    const val = await this.getValue(key);
    if (val === null) return fallback;
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  async updateSetting(
    key: string,
    value: string,
    description: string | undefined,
    actor: AuthenticatedUser,
    ipAddress?: string,
    requestId?: string,
  ): Promise<Record<string, unknown>> {
    const existing = await this.settingModel.findOne({ key }).exec();
    if (!existing) {
      throw new NotFoundException({
        code: 'SETTING_NOT_FOUND',
        message: `System setting '${key}' not found`,
      });
    }

    const oldValue = { value: existing.value, description: existing.description };
    existing.value = value;
    if (description !== undefined) {
      existing.description = description;
    }
    existing.updatedBy = actor.userId;
    await existing.save();

    try {
      await this.redis.del(`${CACHE_PREFIX}${key}`);
    } catch {
      // Ignore cache invalidation errors
    }

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: 'SYSTEM_SETTING_UPDATED',
      entityType: 'SYSTEM_SETTING',
      entityId: key,
      ipAddress,
      requestId,
      oldValue,
      newValue: { value: existing.value, description: existing.description },
    });

    return existing.toJSON() as Record<string, unknown>;
  }
}
