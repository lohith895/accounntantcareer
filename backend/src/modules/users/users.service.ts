import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { Role } from '@common/constants/roles';
import { decryptField, maskLast4 } from '@common/utils/encryption.util';
import {
  buildPaginatedResult,
  PaginatedResult,
  PaginationQuery,
  parsePagination,
} from '@common/utils/pagination.util';
import { User, UserDocument } from './schemas/user.schema';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from './schemas/applicant-profile.schema';
import { Employer, EmployerDocument } from './schemas/employer.schema';
import { HrProfile, HrProfileDocument } from './schemas/hr-profile.schema';

export interface CreateUserWithProfileInput {
  email: string;
  passwordHash: string;
  role: Role;
  fullName: string;
  phone: string;
  permissions?: string[];
  status?: 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';
}

export interface UserWithRoleProfiles {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: string;
  phone?: string | null;
  permissions: string[];
  associatedId?: string;
  applicant: {
    id: string;
    isEntitled: boolean;
    currentCity: string;
    currentState: string;
    totalExperienceYears: number;
  } | null;
  employer: {
    id: string;
    organizationName: string;
    isVerified: boolean;
  } | null;
  hrRecruiter: {
    id: string;
    approvalStatus: string;
    activeVacanciesCount: number;
  } | null;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(ApplicantProfile.name)
    private readonly applicantModel: Model<ApplicantProfileDocument>,
    @InjectModel(Employer.name) private readonly employerModel: Model<EmployerDocument>,
    @InjectModel(HrProfile.name) private readonly hrModel: Model<HrProfileDocument>,
    private readonly configService: ConfigService,
  ) {}

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase().trim() }).exec();
  }

  async findById(userId: string): Promise<UserDocument | null> {
    if (!Types.ObjectId.isValid(userId)) return null;
    return this.userModel.findById(userId).exec();
  }

  async createUserWithProfile(
    input: CreateUserWithProfileInput,
    session?: ClientSession,
  ): Promise<{ user: UserDocument; associatedId?: string }> {
    const userStatus =
      input.status ??
      (input.role === Role.HR_RECRUITER ? 'PENDING_VERIFICATION' : 'ACTIVE');

    const [user] = await this.userModel.create(
      [
        {
          email: input.email.toLowerCase().trim(),
          passwordHash: input.passwordHash,
          role: input.role,
          fullName: input.fullName,
          phone: input.phone,
          permissions: input.permissions ?? [],
          status: userStatus,
        },
      ],
      session ? { session } : undefined,
    );

    let associatedId: string | undefined;

    if (input.role === Role.APPLICANT) {
      const [applicant] = await this.applicantModel.create(
        [
          {
            userId: user._id,
            fullName: input.fullName,
            mobileNumber: input.phone,
            email: user.email,
          },
        ],
        session ? { session } : undefined,
      );
      associatedId = String(applicant._id);
    } else if (input.role === Role.EMPLOYER) {
      const [employer] = await this.employerModel.create(
        [
          {
            userId: user._id,
            organizationName: `${input.fullName} Enterprises`,
            tradeName: input.fullName,
            contactPerson: input.fullName,
            contactPhone: input.phone,
            contactEmail: user.email,
          },
        ],
        session ? { session } : undefined,
      );
      associatedId = String(employer._id);
    } else if (input.role === Role.HR_RECRUITER) {
      const [hr] = await this.hrModel.create(
        [
          {
            userId: user._id,
            fullName: input.fullName,
            mobileNumber: input.phone,
            email: user.email,
            approvalStatus: 'PENDING',
          },
        ],
        session ? { session } : undefined,
      );
      associatedId = String(hr._id);
    }

    return { user, associatedId };
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.userModel.updateOne({ _id: userId }, { $set: { passwordHash } }).exec();
  }

  async getUserWithProfiles(userId: string): Promise<UserWithRoleProfiles | null> {
    const user = await this.findById(userId);
    if (!user) return null;

    const [applicant, employer, hr] = await Promise.all([
      user.role === Role.APPLICANT
        ? this.applicantModel.findOne({ userId: user._id }).exec()
        : Promise.resolve(null),
      user.role === Role.EMPLOYER
        ? this.employerModel.findOne({ userId: user._id }).exec()
        : Promise.resolve(null),
      user.role === Role.HR_RECRUITER
        ? this.hrModel.findOne({ userId: user._id }).exec()
        : Promise.resolve(null),
    ]);

    const associatedId = applicant
      ? String(applicant._id)
      : employer
        ? String(employer._id)
        : hr
          ? String(hr._id)
          : undefined;

    return {
      id: String(user._id),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      status: user.status,
      phone: user.phone ?? null,
      permissions: user.permissions ?? [],
      associatedId,
      applicant: applicant
        ? {
            id: String(applicant._id),
            isEntitled: Boolean(
              applicant.isEntitled &&
                (!applicant.entitlementValidUntil ||
                  applicant.entitlementValidUntil.getTime() > Date.now()),
            ),
            currentCity: applicant.currentCity,
            currentState: applicant.currentState,
            totalExperienceYears: applicant.totalExperienceYears,
          }
        : null,
      employer: employer
        ? {
            id: String(employer._id),
            organizationName: employer.organizationName,
            isVerified: employer.isVerified,
          }
        : null,
      hrRecruiter: hr
        ? {
            id: String(hr._id),
            approvalStatus: hr.approvalStatus,
            activeVacanciesCount: hr.activeVacanciesCount,
          }
        : null,
    };
  }

  async listUsers(query: PaginationQuery): Promise<PaginatedResult<Record<string, unknown>>> {
    const { page, limit, skip, sort, q } = parsePagination(query);
    const filter: Record<string, unknown> = {};
    if (q) {
      filter.$or = [
        { email: { $regex: q, $options: 'i' } },
        { fullName: { $regex: q, $options: 'i' } },
      ];
    }

    const [users, total] = await Promise.all([
      this.userModel
        .find(filter)
        .select('-passwordHash')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);

    return buildPaginatedResult(
      users.map((u) => u.toJSON() as Record<string, unknown>),
      total,
      page,
      limit,
    );
  }

  async getHrProfileForViewer(
    hrId: string,
    includeUnmaskedPii: boolean,
  ): Promise<Record<string, unknown> | null> {
    if (!Types.ObjectId.isValid(hrId)) return null;
    const hr = await this.hrModel.findById(hrId).exec();
    if (!hr) return null;

    const json = hr.toJSON() as Record<string, unknown>;
    const key = this.configService.getOrThrow<string>('AES_ENCRYPTION_KEY');

    delete json.bankAccountNumberEnc;
    delete json.panNumberEnc;

    if (includeUnmaskedPii) {
      json.bankAccountNumber = hr.bankAccountNumberEnc
        ? decryptField(hr.bankAccountNumberEnc, key)
        : null;
      json.panNumber = hr.panNumberEnc ? decryptField(hr.panNumberEnc, key) : null;
    } else {
      json.bankAccountNumber = maskLast4(hr.bankAccountNumberLast4);
      json.panNumber = maskLast4(hr.panNumberLast4);
    }

    return json;
  }
}
