import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { StorageService } from '@common/storage/storage.service';
import {
  ApplicantProfile,
  ApplicantProfileDocument,
} from '@modules/users/schemas/applicant-profile.schema';
import {
  ConfirmResumeUploadDto,
  RequestResumeUploadDto,
  UpdateApplicantDto,
} from './dto/applicant.dto';

const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

@Injectable()
export class ApplicantsService {
  constructor(
    @InjectModel(ApplicantProfile.name)
    private readonly applicantModel: Model<ApplicantProfileDocument>,
    private readonly storageService: StorageService,
  ) {}

  async getByUserId(userId: string): Promise<ApplicantProfileDocument> {
    const applicant = await this.applicantModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();
    if (!applicant) {
      throw new NotFoundException({
        code: 'APPLICANT_NOT_FOUND',
        message: 'Applicant profile not found',
      });
    }
    return applicant;
  }

  async getMe(userId: string): Promise<Record<string, unknown>> {
    const applicant = await this.getByUserId(userId);
    return applicant.toJSON() as Record<string, unknown>;
  }

  async updateMe(
    userId: string,
    dto: UpdateApplicantDto,
  ): Promise<Record<string, unknown>> {
    const applicant = await this.getByUserId(userId);
    const updates = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    Object.assign(applicant, updates);
    await applicant.save();
    return applicant.toJSON() as Record<string, unknown>;
  }

  async requestResumeUpload(
    userId: string,
    dto: RequestResumeUploadDto,
  ): Promise<{ uploadUrl: string; key: string; bucket: string; expiresInSeconds: number }> {
    const applicant = await this.getByUserId(userId);
    const lower = dto.fileName.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      throw new BadRequestException({
        code: 'INVALID_RESUME_FORMAT',
        message: 'Resume must be a .pdf or .docx file',
      });
    }

    const now = new Date();
    const safeName = dto.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `resumes/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${String(applicant._id)}-${safeName}`;
    return {
      uploadUrl: '/api/v1/files',
      key,
      bucket: 'local',
      expiresInSeconds: 900,
    };
  }

  async confirmResumeUpload(
    userId: string,
    dto: ConfirmResumeUploadDto,
  ): Promise<Record<string, unknown>> {
    const applicant = await this.getByUserId(userId);
    if (!dto.key.startsWith('resumes/')) {
      throw new BadRequestException({
        code: 'INVALID_RESUME_KEY',
        message: 'Resume key does not belong to resumes folder',
      });
    }

    const check = await this.storageService.exists(dto.key);
    if (!check.exists) {
      throw new BadRequestException({
        code: 'RESUME_NOT_UPLOADED',
        message: 'Uploaded resume object not found in storage',
      });
    }

    if (!check.size || check.size > MAX_RESUME_BYTES) {
      throw new BadRequestException({
        code: 'RESUME_TOO_LARGE',
        message: 'Resume size must not exceed 5 MB',
      });
    }

    applicant.resumes.push({
      key: dto.key,
      fileName: dto.fileName,
      contentType: dto.key.toLowerCase().endsWith('.docx')
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'application/pdf',
      sizeBytes: check.size,
      uploadedAt: new Date(),
    });
    applicant.resumeUrl = dto.key;
    await applicant.save();

    return applicant.toJSON() as Record<string, unknown>;
  }
}
