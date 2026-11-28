import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

export interface StoredFileResult {
  key: string;
  size: number;
}

export interface PresignedUploadResult {
  uploadUrl: string;
  key: string;
  bucket: string;
  expiresInSeconds: number;
}

export abstract class StorageService {
  abstract put(
    folder: string,
    ext: string,
    buffer: Buffer,
  ): Promise<StoredFileResult>;
  abstract putAtKey(key: string, buffer: Buffer): Promise<StoredFileResult>;
  abstract getStream(
    key: string,
    range?: { start: number; end: number },
  ): Promise<{ stream: NodeJS.ReadableStream; size: number }>;
  abstract delete(key: string): Promise<void>;
  abstract exists(key: string): Promise<{ exists: boolean; size?: number }>;
  abstract signUrl(key: string, expiresInSeconds?: number): string;
  abstract verifySignedUrl(token: string): { key: string };
  abstract ping(): Promise<boolean>;
  abstract resolveSafePath(key: string): string;
}

@Injectable()
export class LocalDiskStorage extends StorageService {
  private readonly rootDir: string;
  private readonly fileUrlSecret: string;

  constructor(private readonly configService: ConfigService) {
    super();
    this.rootDir = path.resolve(
      this.configService.get<string>('STORAGE_DIR', './storage'),
    );
    this.fileUrlSecret = this.configService.get<string>(
      'FILE_URL_SECRET',
      'dev-file-url-secret-accountantscareer-32chars',
    );
  }

  resolveSafePath(key: string): string {
    if (!key || key.includes('\0') || key.startsWith('/') || key.startsWith('\\')) {
      throw new BadRequestException({
        code: 'INVALID_STORAGE_KEY',
        message: 'Invalid storage key',
      });
    }
    const normalized = path.posix.normalize(key.replace(/\\/g, '/'));
    if (normalized.startsWith('..') || normalized.includes('/../')) {
      throw new BadRequestException({
        code: 'PATH_TRAVERSAL_REJECTED',
        message: 'Path traversal is not permitted',
      });
    }
    const resolved = path.resolve(this.rootDir, normalized);
    if (
      resolved !== this.rootDir &&
      !resolved.startsWith(this.rootDir + path.sep)
    ) {
      throw new BadRequestException({
        code: 'PATH_TRAVERSAL_REJECTED',
        message: 'Resolved path escapes storage directory',
      });
    }
    return resolved;
  }

  async put(
    folder: string,
    ext: string,
    buffer: Buffer,
  ): Promise<StoredFileResult> {
    const cleanFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '');
    const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'bin';
    const now = new Date();
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const key = `${cleanFolder}/${yyyy}/${mm}/${uuidv4()}.${cleanExt}`;
    return this.putAtKey(key, buffer);
  }

  async putAtKey(key: string, buffer: Buffer): Promise<StoredFileResult> {
    const fullPath = this.resolveSafePath(key);
    await fs.promises.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.promises.writeFile(fullPath, buffer);
    return { key, size: buffer.length };
  }

  async getStream(
    key: string,
    range?: { start: number; end: number },
  ): Promise<{ stream: NodeJS.ReadableStream; size: number }> {
    const fullPath = this.resolveSafePath(key);
    const stat = await fs.promises.stat(fullPath);
    const stream = range
      ? fs.createReadStream(fullPath, { start: range.start, end: range.end })
      : fs.createReadStream(fullPath);
    return { stream, size: stat.size };
  }

  async delete(key: string): Promise<void> {
    const fullPath = this.resolveSafePath(key);
    await fs.promises.rm(fullPath, { force: true });
  }

  async exists(key: string): Promise<{ exists: boolean; size?: number }> {
    try {
      const fullPath = this.resolveSafePath(key);
      const stat = await fs.promises.stat(fullPath);
      return { exists: stat.isFile(), size: stat.size };
    } catch {
      return { exists: false };
    }
  }

  signUrl(key: string, expiresInSeconds = 900): string {
    this.resolveSafePath(key);
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const payload = Buffer.from(JSON.stringify({ key, exp })).toString(
      'base64url',
    );
    const sig = createHmac('sha256', this.fileUrlSecret)
      .update(payload)
      .digest('base64url');
    return `/api/v1/files/signed/${payload}.${sig}`;
  }

  verifySignedUrl(token: string): { key: string } {
    const parts = token.split('.');
    if (parts.length !== 2) {
      throw new UnauthorizedException({
        code: 'INVALID_SIGNED_URL',
        message: 'Malformed file token',
      });
    }
    const [payload, sig] = parts;
    const expected = createHmac('sha256', this.fileUrlSecret)
      .update(payload)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException({
        code: 'INVALID_SIGNED_URL',
        message: 'Invalid file signature',
      });
    }

    let decoded: { key?: string; exp?: number };
    try {
      decoded = JSON.parse(
        Buffer.from(payload, 'base64url').toString('utf8'),
      ) as { key?: string; exp?: number };
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_SIGNED_URL',
        message: 'Corrupt file token payload',
      });
    }

    if (!decoded.key || typeof decoded.exp !== 'number') {
      throw new UnauthorizedException({
        code: 'INVALID_SIGNED_URL',
        message: 'Incomplete file token',
      });
    }

    if (decoded.exp < Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException({
        code: 'SIGNED_URL_EXPIRED',
        message: 'Signed file URL has expired',
      });
    }

    this.resolveSafePath(decoded.key);
    return { key: decoded.key };
  }

  async ping(): Promise<boolean> {
    try {
      await fs.promises.mkdir(this.rootDir, { recursive: true });
      await fs.promises.access(this.rootDir, fs.constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }
}
