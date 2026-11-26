import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { memoryStorage } from 'multer';
import { Public } from '@common/decorators/public.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { AuthenticatedUser } from '@common/constants/roles';
import { RequestWithId } from '@common/middleware/request-id.middleware';
import { FilesService } from './files.service';

@ApiTags('Files')
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post()
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a file via multipart form-data (magic bytes verified)' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  async upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('folder') folder: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ key: string; size: number; contentType: string }> {
    return this.filesService.uploadFile(file, folder ?? 'documents', user);
  }

  @Public()
  @Get('signed/:token')
  @ApiOperation({ summary: 'Download or stream a file using an HMAC-signed 15m token' })
  async streamSigned(
    @Param('token') token: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.filesService.getSignedStream(
      token,
      req.headers.range,
    );
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Accept-Ranges', 'bytes');

    if (result.isRange && result.start !== undefined && result.end !== undefined) {
      const chunkSize = result.end - result.start + 1;
      res.status(HttpStatus.PARTIAL_CONTENT);
      res.setHeader(
        'Content-Range',
        `bytes ${result.start}-${result.end}/${result.size}`,
      );
      res.setHeader('Content-Length', String(chunkSize));
    } else {
      res.status(HttpStatus.OK);
      res.setHeader('Content-Length', String(result.size));
    }

    result.stream.pipe(res);
  }

  @Get('*')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Download an owned or permitted file by key' })
  async download(
    @Req() req: RequestWithId,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ): Promise<void> {
    const rawParam = (req.params as Record<string, string>)['0'] ?? '';
    const key = decodeURIComponent(rawParam);
    const result = await this.filesService.getAuthorizedStream(
      key,
      user,
      req.ip,
      req.requestId,
    );
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Length', String(result.size));
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${result.fileName.replace(/"/g, '')}"`,
    );
    result.stream.pipe(res);
  }
}
