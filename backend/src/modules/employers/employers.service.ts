import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { AuthenticatedUser } from '@common/constants/roles';
import { StorageService } from '@common/storage/storage.service';
import { runInTransaction } from '@common/utils/transaction.helper';
import {
  buildPaginatedResult,
  PaginatedResult,
  PaginationQuery,
  parsePagination,
} from '@common/utils/pagination.util';
import { AuditService } from '@modules/audit/audit.service';
import { Employer, EmployerDocument } from '@modules/users/schemas/employer.schema';
import {
  EmployerContact,
  EmployerContactDocument,
} from './schemas/employer-contact.schema';
import { RequestDocumentUploadDto, UpdateEmployerDto } from './dto/employer.dto';

export interface EmployerWithContact extends Record<string, unknown> {
  contact: Record<string, unknown> | null;
}

@Injectable()
export class EmployersService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Employer.name) private readonly employerModel: Model<EmployerDocument>,
    @InjectModel(EmployerContact.name)
    private readonly contactModel: Model<EmployerContactDocument>,
    private readonly storageService: StorageService,
    private readonly auditService: AuditService,
  ) {}

  async getByUserId(userId: string): Promise<EmployerWithContact> {
    const employer = await this.employerModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();
    if (!employer) {
      throw new NotFoundException({
        code: 'EMPLOYER_NOT_FOUND',
        message: 'Employer profile not found',
      });
    }

    const contact = await this.getContactByEmployerId(String(employer._id), employer);
    return {
      ...(employer.toJSON() as Record<string, unknown>),
      contact,
    };
  }

  async getById(employerId: string): Promise<EmployerDocument | null> {
    if (!Types.ObjectId.isValid(employerId)) return null;
    return this.employerModel.findById(employerId).exec();
  }

  async getContactByEmployerId(
    employerId: string,
    fallbackEmployer?: EmployerDocument | null,
  ): Promise<Record<string, unknown> | null> {
    if (!Types.ObjectId.isValid(employerId)) return null;
    const contact = await this.contactModel
      .findOne({ employerId: new Types.ObjectId(employerId) })
      .exec();
    if (contact) {
      return contact.toJSON() as Record<string, unknown>;
    }
    if (fallbackEmployer) {
      return {
        employerId: String(fallbackEmployer._id),
        officeAddress: fallbackEmployer.officeAddress,
        contactPerson: fallbackEmployer.contactPerson,
        contactPhone: fallbackEmployer.contactPhone,
        contactEmail: fallbackEmployer.contactEmail,
      };
    }
    return null;
  }

  async updateMe(userId: string, dto: UpdateEmployerDto): Promise<EmployerWithContact> {
    const employer = await this.employerModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();
    if (!employer) {
      throw new NotFoundException({
        code: 'EMPLOYER_NOT_FOUND',
        message: 'Employer profile not found',
      });
    }

    const profileUpdates: Record<string, unknown> = {};
    const profileFields = [
      'organizationName',
      'tradeName',
      'industry',
      'businessType',
      'state',
      'district',
      'cityArea',
      'gstNumber',
    ] as const;
    for (const field of profileFields) {
      if (dto[field] !== undefined) {
        profileUpdates[field] = dto[field];
      }
    }

    const contactUpdates: Record<string, unknown> = {};
    const contactFields = [
      'officeAddress',
      'contactPerson',
      'contactPhone',
      'contactEmail',
    ] as const;
    for (const field of contactFields) {
      if (dto[field] !== undefined) {
        contactUpdates[field] = dto[field];
      }
    }

    await runInTransaction(this.connection, async (session) => {
      if (Object.keys(profileUpdates).length > 0) {
        await this.employerModel
          .updateOne({ _id: employer._id }, { $set: profileUpdates }, { session })
          .exec();
      }
      if (Object.keys(contactUpdates).length > 0) {
        const existingContact = await this.contactModel
          .findOne({ employerId: employer._id })
          .session(session)
          .exec();
        if (existingContact) {
          await this.contactModel
            .updateOne(
              { _id: existingContact._id },
              { $set: contactUpdates },
              { session },
            )
            .exec();
        } else {
          await this.contactModel.create(
            [
              {
                employerId: employer._id,
                officeAddress: dto.officeAddress ?? employer.officeAddress,
                contactPerson: dto.contactPerson ?? employer.contactPerson,
                contactPhone: dto.contactPhone ?? employer.contactPhone,
                contactEmail: dto.contactEmail ?? employer.contactEmail,
              },
            ],
            { session },
          );
        }
      }
    });

    return this.getByUserId(userId);
  }

  async createDocumentUploadUrl(
    userId: string,
    dto: RequestDocumentUploadDto,
  ): Promise<{ uploadUrl: string; key: string; bucket: string; expiresInSeconds: number }> {
    const employer = await this.employerModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();
    if (!employer) {
      throw new NotFoundException({
        code: 'EMPLOYER_NOT_FOUND',
        message: 'Employer profile not found',
      });
    }

    const now = new Date();
    const safeName = dto.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `employers/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${String(employer._id)}-${safeName}`;
    const result = {
      uploadUrl: '/api/v1/files',
      key,
      bucket: 'local',
      expiresInSeconds: 900,
    };

    await this.employerModel
      .updateOne(
        { _id: employer._id },
        {
          $push: {
            documents: {
              key: result.key,
              fileName: dto.fileName,
              contentType: dto.contentType,
              documentType: dto.documentType ?? 'GENERAL',
              uploadedAt: new Date(),
            },
          },
        },
      )
      .exec();

    return result;
  }

  async listForAdmin(
    query: PaginationQuery & { verificationStatus?: string },
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    const { page, limit, skip, sort, q } = parsePagination(query);
    const filter: Record<string, unknown> = {};
    if (query.verificationStatus) {
      filter.verificationStatus = query.verificationStatus;
    }
    if (q) {
      filter.$or = [
        { organizationName: { $regex: q, $options: 'i' } },
        { district: { $regex: q, $options: 'i' } },
        { industry: { $regex: q, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.employerModel.find(filter).sort(sort).skip(skip).limit(limit).exec(),
      this.employerModel.countDocuments(filter).exec(),
    ]);

    return buildPaginatedResult(
      items.map((item) => item.toJSON() as Record<string, unknown>),
      total,
      page,
      limit,
    );
  }

  async setVerificationStatus(
    employerId: string,
    status: 'VERIFIED' | 'REJECTED' | 'SUSPENDED',
    actor: AuthenticatedUser,
    reason?: string,
    ipAddress?: string,
    requestId?: string,
  ): Promise<Record<string, unknown>> {
    if (!Types.ObjectId.isValid(employerId)) {
      throw new NotFoundException({
        code: 'EMPLOYER_NOT_FOUND',
        message: 'Employer not found',
      });
    }

    const employer = await this.employerModel.findById(employerId).exec();
    if (!employer) {
      throw new NotFoundException({
        code: 'EMPLOYER_NOT_FOUND',
        message: 'Employer not found',
      });
    }

    const oldValue = {
      verificationStatus: employer.verificationStatus,
      isVerified: employer.isVerified,
    };

    employer.verificationStatus = status;
    employer.isVerified = status === 'VERIFIED';
    await employer.save();

    await this.auditService.log({
      userId: actor.userId,
      role: actor.role,
      action: `EMPLOYER_${status}`,
      entityType: 'EMPLOYER',
      entityId: String(employer._id),
      ipAddress,
      requestId,
      oldValue,
      newValue: {
        verificationStatus: employer.verificationStatus,
        isVerified: employer.isVerified,
        reason: reason ?? null,
      },
    });

    return employer.toJSON() as Record<string, unknown>;
  }
}
