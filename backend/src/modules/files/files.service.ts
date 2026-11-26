import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as fileType from 'file-type';
import { AdminPermission, AuthenticatedUser, Role } from '@common/constants/roles';
import { StorageService } from '@common/storage/storage.service';
import { AuditService } from '@modules/audit/audit.service';
import {
  FileMetadata,
  FileMetadataDocument,
} from './schemas/file-metadata.schema';

export const ALLOWED_FILE_MIME_TYPES = new Set<string>([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
]);

const FOLDER_MAX_BYTES: Record<string, number> = {
  resumes: 5 * 1024 * 1024,
  documents: 5 * 1024 * 1024,
  'id-proofs': 5 * 1024 * 1024,
  employers: 5 * 1024 * 1024,
  assessments: 5 * 1024 * 1024,
};

const MIME_TO_CONTENT_TYPE: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  mp4: 'video/mp4',
};

@Injectable()
export class FilesService {
  constructor(
    @InjectModel(FileMetadata.name)
    private readonly fileModel: Model<FileMetadataDocument>,
    private readonly storageService: StorageService,
    private readonly auditService: AuditService,
  ) {}

  async detectAndValidateMagicBytes(
    buffer: Buffer,
  ): Promise<{ mime: string; ext: string }> {
    const detected = await fileType.fromBuffer(buffer);
    if (!detected || !ALLOWED_FILE_MIME_TYPES.has(detected.mime)) {
      throw new BadRequestException({
        code: 'INVALID_FILE_TYPE',
        message: 'Allowed file types (verified by magic bytes): PDF, DOC, DOCX, JPG, PNG',
      });
    }
    return { mime: detected.mime, ext: detected.ext };
  }

  async uploadFile(
    file: Express.Multer.File | undefined,
    folderRaw: string,
    actor: AuthenticatedUser,
  ): Promise<{ key: string; size: number; contentType: string }> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException({
        code: 'FILE_REQUIRED',
        message: 'A non-empty file is required',
      });
    }

    const folder = (folderRaw || 'documents')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '');
    const maxBytes = FOLDER_MAX_BYTES[folder] ?? 5 * 1024 * 1024;
    if (file.buffer.length > maxBytes) {
      throw new PayloadTooLargeException({
        code: 'FILE_TOO_LARGE',
        message: `File exceeds ${Math.round(maxBytes / (1024 * 1024))} MB limit for ${folder}`,
      });
    }

    const { mime, ext } = await this.detectAndValidateMagicBytes(file.buffer);
    const stored = await this.storageService.put(folder, ext, file.buffer);

    const isPii = folder === 'resumes' || folder === 'id-proofs';
    await this.fileModel.create({
      key: stored.key,
      ownerUserId: new Types.ObjectId(actor.userId),
      folder,
      contentType: mime,
      size: stored.size,
      originalName: file.originalname || `${folder}.${ext}`,
      isPii,
      isRecording: folder === 'recordings',
    });

    return {
      key: stored.key,
      size: stored.size,
      contentType: mime,
    };
  }

  async getAuthorizedStream(
    key: string,
    actor: AuthenticatedUser,
    ipAddress?: string,
    requestId?: string,
  ): Promise<{
    stream: NodeJS.ReadableStream;
    size: number;
    contentType: string;
    fileName: string;
  }> {
    this.storageService.resolveSafePath(key);
    const meta = await this.fileModel.findOne({ key }).exec();
    const isRecording = key.startsWith('recordings/') || Boolean(meta?.isRecording);
    const isPii =
      key.startsWith('resumes/') ||
      key.startsWith('id-proofs/') ||
      Boolean(meta?.isPii);

    const isOwner = meta && String(meta.ownerUserId) === actor.userId;
    const hasPiiPerm =
      actor.role === Role.ADMIN &&
      (actor.permissions.includes('*') ||
        actor.permissions.includes(AdminPermission.PII_READ));
    const hasRecPerm =
      actor.role === Role.ADMIN ||
      actor.permissions.includes('recording.read');

    if (!isOwner && !(isPii && hasPiiPerm) && !(isRecording && hasRecPerm)) {
      throw new ForbiddenException({
        code: 'FORBIDDEN_FILE_ACCESS',
        message: 'You do not have permission to access this file',
      });
    }

    const check = await this.storageService.exists(key);
    if (!check.exists) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'File not found' });
    }

    if (isPii || isRecording) {
      await this.auditService.log({
        userId: actor.userId,
        role: actor.role,
        action: isRecording ? 'RECORDING_FILE_READ' : 'PII_FILE_READ',
        entityType: 'FileMetadata',
        entityId: key,
        ipAddress,
        requestId,
      });
    }

    const { stream, size } = await this.storageService.getStream(key);
    const ext = key.split('.').pop()?.toLowerCase() ?? '';
    const contentType =
      meta?.contentType ?? MIME_TO_CONTENT_TYPE[ext] ?? 'application/octet-stream';

    return {
      stream,
      size,
      contentType,
      fileName: meta?.originalName ?? key.split('/').pop() ?? 'file',
    };
  }

  async getSignedStream(
    token: string,
    rangeHeader?: string,
  ): Promise<{
    stream: NodeJS.ReadableStream;
    size: number;
    contentType: string;
    start?: number;
    end?: number;
    isRange: boolean;
  }> {
    const { key } = this.storageService.verifySignedUrl(token);
    const check = await this.storageService.exists(key);
    if (!check.exists || typeof check.size !== 'number') {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'File not found' });
    }

    const totalSize = check.size;
    const ext = key.split('.').pop()?.toLowerCase() ?? '';
    const meta = await this.fileModel.findOne({ key }).exec();
    const contentType =
      meta?.contentType ?? MIME_TO_CONTENT_TYPE[ext] ?? 'application/octet-stream';

    if (rangeHeader && rangeHeader.startsWith('bytes=')) {
      const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-');
      const start = startStr ? parseInt(startStr, 10) : 0;
      const end = endStr ? Math.min(parseInt(endStr, 10), totalSize - 1) : totalSize - 1;
      if (
        Number.isNaN(start) ||
        Number.isNaN(end) ||
        start < 0 ||
        end < start ||
        start >= totalSize
      ) {
        throw new BadRequestException({
          code: 'INVALID_RANGE',
          message: 'Invalid byte range',
        });
      }
      const { stream } = await this.storageService.getStream(key, { start, end });
      return {
        stream,
        size: totalSize,
        contentType,
        start,
        end,
        isRange: true,
      };
    }

    const { stream } = await this.storageService.getStream(key);
    return { stream, size: totalSize, contentType, isRange: false };
  }
}
