import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { AuthenticatedUser } from '@common/constants/roles';
import { StorageService } from '@common/storage/storage.service';
import { encryptField } from '@common/utils/encryption.util';
import { runInTransaction } from '@common/utils/transaction.helper';
import {
  buildPaginatedResult,
  PaginatedResult,
  PaginationQuery,
  parsePagination,
} from '@common/utils/pagination.util';
import { AuditService } from '@modules/audit/audit.service';
import { HrProfile, HrProfileDocument } from '@modules/users/schemas/hr-profile.schema';
import { User, UserDocument } from '@modules/users/schemas/user.schema';
import {
  RequestIdProofUploadDto,
  UpdateHrAvailabilityDto,
  UpdateHrBankDto,
  UpdateHrProfileDto,
} from './dto/hr.dto';

@Injectable()
export class HrService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(HrProfile.name) private readonly hrModel: Model<HrProfileDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly configService: ConfigService,
    private readonly storageService: StorageService,
    private readonly auditService: AuditService,
  ) {}

  async getMe(userId: string): Promise<Record<string, unknown>> {
    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({
        code: 'HR_NOT_FOUND',
        message: 'HR Recruiter profile not found',
      });
    }
    return this.sanitizeProfile(hr);
  }

  async updateMe(
    userId: string,
    dto: UpdateHrProfileDto,
  ): Promise<Record<string, unknown>> {
    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({
        code: 'HR_NOT_FOUND',
        message: 'HR Recruiter profile not found',
      });
    }

    if (dto.totalRecruitmentExpYears !== undefined) {
      hr.totalRecruitmentExpYears = dto.totalRecruitmentExpYears;
    }
    if (dto.accountingHiringExpYears !== undefined) {
      hr.accountingHiringExpYears = dto.accountingHiringExpYears;
    }
    if (dto.currentEmploymentStatus !== undefined) {
      hr.currentEmploymentStatus = dto.currentEmploymentStatus;
    }
    if (dto.workingHoursAvailability !== undefined) {
      hr.workingHoursAvailability = dto.workingHoursAvailability;
    }
    if (dto.languagesSpoken !== undefined) {
      hr.languagesSpoken = dto.languagesSpoken;
    }

    await hr.save();
    return this.sanitizeProfile(hr);
  }

  async updateAvailability(
    userId: string,
    dto: UpdateHrAvailabilityDto,
  ): Promise<Record<string, unknown>> {
    return this.updateMe(userId, {
      workingHoursAvailability: dto.workingHoursAvailability,
    });
  }

  async createIdProofUploadUrl(
    userId: string,
    dto: RequestIdProofUploadDto,
  ): Promise<{ uploadUrl: string; key: string; bucket: string; expiresInSeconds: number }> {
    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({
        code: 'HR_NOT_FOUND',
        message: 'HR Recruiter profile not found',
      });
    }

    const now = new Date();
    const safeName = dto.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `id-proofs/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${String(hr._id)}-${safeName}`;
    const result = {
      uploadUrl: '/api/v1/files',
      key,
      bucket: 'local',
      expiresInSeconds: 900,
    };

    hr.idProofType = dto.idProofType;
    hr.idProofKey = result.key;
    hr.idProofFileName = dto.fileName;
    await hr.save();

    return result;
  }

  async updateBankDetails(
    userId: string,
    dto: UpdateHrBankDto,
  ): Promise<Record<string, unknown>> {
    const hr = await this.hrModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();
    if (!hr) {
      throw new NotFoundException({
        code: 'HR_NOT_FOUND',
        message: 'HR Recruiter profile not found',
      });
    }

    const hexKey = this.configService.getOrThrow<string>('AES_ENCRYPTION_KEY');

    hr.bankAccountName = dto.bankAccountName;
    hr.bankAccountNumberEnc = encryptField(dto.bankAccountNumber, hexKey);
    hr.bankAccountNumberLast4 = dto.bankAccountNumber.slice(-4);
    hr.bankIfsc = dto.bankIfsc;
    hr.panNumberEnc = encryptField(dto.panNumber, hexKey);
    hr.panNumberLast4 = dto.panNumber.slice(-4);

    await hr.save();
    return this.sanitizeProfile(hr);
  }

  async listForAdmin(
    query: PaginationQuery & { approvalStatus?: string },
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    const { page, limit, skip, sort, q } = parsePagination(query);
    const filter: Record<string, unknown> = {};
    if (query.approvalStatus) {
      filter.approvalStatus = query.approvalStatus;
    }
    if (q) {
      filter.$or = [
        { fullName: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.hrModel.find(filter).sort(sort).skip(skip).limit(limit).exec(),
      this.hrModel.countDocuments(filter).exec(),
    ]);

    return buildPaginatedResult(
      items.map((item) => this.sanitizeProfile(item)),
      total,
      page,
      limit,
    );
  }

  async setApprovalStatus(
    hrId: string,
    status: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
    actor: AuthenticatedUser,
    reason?: string,
    ipAddress?: string,
    requestId?: string,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(hrId)) {
      throw new NotFoundException({
        code: 'HR_NOT_FOUND',
        message: 'HR Recruiter not found',
      });
    }

    const hr = await this.hrModel.findById(hrId).exec();
    if (!hr) {
      throw new NotFoundException({
        code: 'HR_NOT_FOUND',
        message: 'HR Recruiter not found',
      });
    }

    const oldStatus = hr.approvalStatus;
    const newUserStatus = status === 'APPROVED' ? 'ACTIVE' : 'SUSPENDED';

    await runInTransaction(this.connection, async (session) => {
      hr.approvalStatus = status;
      hr.approvedAt = status === 'APPROVED' ? new Date() : null;
      await hr.save({ session });

      await this.userModel
        .updateOne(
          { _id: hr.userId },
          { $set: { status: newUserStatus } },
          { session },
        )
        .exec();

      await this.auditService.log(
        {
          userId: actor.userId,
          role: actor.role,
          action: `HR_RECRUITER_${status}`,
          entityType: 'HR_RECRUITER',
          entityId: String(hr._id),
          ipAddress,
          requestId,
          oldValue: { approvalStatus: oldStatus },
          newValue: {
            approvalStatus: status,
            userStatus: newUserStatus,
            reason: reason ?? null,
          },
        },
        session,
      );
    });

    return this.sanitizeProfile(hr);
  }

  private sanitizeProfile(hr: HrProfileDocument): Record<string, unknown> {
    const json = hr.toJSON() as Record<string, unknown>;
    delete json.bankAccountNumberEnc;
    delete json.panNumberEnc;
    json.bankAccountNumber = hr.bankAccountNumberLast4
      ? `****${hr.bankAccountNumberLast4}`
      : null;
    json.panNumber = hr.panNumberLast4 ? `****${hr.panNumberLast4}` : null;
    return json;
  }
}
