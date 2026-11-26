import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { LocalDiskStorage } from '@common/storage/storage.service';
import { FilesService } from './files.service';

describe('LocalDiskStorage & FilesService', () => {
  let tmpDir: string;
  let storage: LocalDiskStorage;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-storage-'));
    const cfg = {
      get: (key: string, fallback?: string) => {
        if (key === 'STORAGE_DIR') return tmpDir;
        if (key === 'FILE_URL_SECRET') return '0123456789abcdef0123456789abcdef';
        return fallback;
      },
    } as unknown as ConfigService;
    storage = new LocalDiskStorage(cfg);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('rejects path traversal attempts outside STORAGE_DIR', () => {
    expect(() => storage.resolveSafePath('../etc/passwd')).toThrow(
      BadRequestException,
    );
    expect(() => storage.resolveSafePath('resumes/../../secret.txt')).toThrow(
      BadRequestException,
    );
    expect(() => storage.resolveSafePath('/etc/passwd')).toThrow(
      BadRequestException,
    );
  });

  it('verifies magic bytes and rejects disguised executable/text files', async () => {
    const filesService = new FilesService(
      {} as never,
      storage,
      {} as never,
    );

    const fakePdf = Buffer.from('NOT_A_REAL_PDF_JUST_TEXT');
    await expect(
      filesService.detectAndValidateMagicBytes(fakePdf),
    ).rejects.toThrow(BadRequestException);

    // Valid PDF magic header (%PDF-1.4)
    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');
    const detected = await filesService.detectAndValidateMagicBytes(validPdf);
    expect(detected.mime).toBe('application/pdf');
    expect(detected.ext).toBe('pdf');
  });

  it('rejects expired signed URLs and accepts valid ones', async () => {
    const stored = await storage.put('resumes', 'pdf', Buffer.from('%PDF-1.4'));
    const validUrl = storage.signUrl(stored.key, 900);
    const validToken = validUrl.split('/').pop()!;
    expect(storage.verifySignedUrl(validToken).key).toBe(stored.key);

    const expiredUrl = storage.signUrl(stored.key, -10);
    const expiredToken = expiredUrl.split('/').pop()!;
    expect(() => storage.verifySignedUrl(expiredToken)).toThrow(
      UnauthorizedException,
    );
  });
});
