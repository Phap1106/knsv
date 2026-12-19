import {
  Controller,
  Post,
  Get,
  Param,
  Query,
  Body,
  Headers,
  Res,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { FilesService } from './files.service';
import { ShieldPreviewService } from './shield-preview.service';
import { SYSTEM_HARD_MAX_UPLOAD_BYTES } from './plan-file-limits.util';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthService } from '../auth/auth.service';

@Controller('api')
export class FilesController {
  constructor(
    private readonly filesService: FilesService,
    private readonly shieldPreviewService: ShieldPreviewService,
    private readonly authService: AuthService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post('deals/:dealId/files')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: SYSTEM_HARD_MAX_UPLOAD_BYTES + 1024 * 1024 },
    }),
  )
  async uploadFile(
    @Req() req: any,
    @Param('dealId') dealId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const profile = await this.authService.getProfile(req.user.sub);
    return this.filesService.uploadAndProtectFile(
      req.user.sub,
      dealId,
      file,
      profile.brandName || profile.fullName,
      profile.planTier,
    );
  }

  @Get('public/previews/:previewFileName')
  async servePreview(
    @Param('previewFileName') previewFileName: string,
    @Res() res: Response,
  ) {
    const fullPath = this.filesService.getPublicPreviewPath(previewFileName);
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.sendFile(fullPath);
  }

  @Get('public/rooms/:roomCode/files/:fileId/shield-tiles')
  async getScrambledShieldTiles(
    @Param('roomCode') roomCode: string,
    @Param('fileId') fileId: string,
    @Req() req: any,
    @Headers('x-room-token') roomToken?: string,
    @Headers('authorization') authHeader?: string,
  ) {
    const ip =
      (req.headers['x-forwarded-for'] as string) ||
      req.socket?.remoteAddress ||
      '127.0.0.1';
    return this.shieldPreviewService.buildScrambledCanvasTiles(
      roomCode,
      fileId,
      roomToken,
      authHeader,
      ip,
    );
  }

  @Post('public/rooms/:roomCode/files/:fileId/loupe')
  @HttpCode(HttpStatus.OK)
  async inspectLoupe(
    @Param('roomCode') roomCode: string,
    @Param('fileId') fileId: string,
    @Body() body: { nx: number; ny: number },
    @Headers('x-room-token') roomToken?: string,
    @Headers('authorization') authHeader?: string,
  ) {
    return this.shieldPreviewService.inspectMicroLoupePatch(
      roomCode,
      fileId,
      body?.nx,
      body?.ny,
      roomToken,
      authHeader,
    );
  }

  @Post('public/rooms/:roomCode/files/:fileId/sign-download')
  @HttpCode(HttpStatus.OK)
  async signRoomDownload(
    @Param('roomCode') roomCode: string,
    @Param('fileId') fileId: string,
    @Headers('x-room-token') roomToken?: string,
  ) {
    return this.filesService.createSignedRoomOriginalDownload(
      roomCode,
      fileId,
      roomToken,
    );
  }

  @Get('public/download/:fileId')
  async downloadOriginal(
    @Param('fileId') fileId: string,
    @Query('expires') expires: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ) {
    const { vaultPath, file } =
      await this.filesService.verifyAndGetOriginalVaultFile(fileId, expires, sig);
    const encodedName = encodeURIComponent(file.fileName);
    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodedName}`,
    );
    return res.sendFile(vaultPath);
  }
}
