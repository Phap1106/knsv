import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { AuthService } from './auth.service';
import { UserQrService } from './user-qr.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('api')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly userQrService: UserQrService,
  ) {}

  @Post('auth/register')
  register(@Body() body: any) {
    return this.authService.register(body);
  }

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  login(@Body() body: any, @Req() req: any) {
    const ip =
      (req.headers['x-forwarded-for'] as string) ||
      req.socket?.remoteAddress ||
      '127.0.0.1';
    return this.authService.login(body, ip);
  }

  @UseGuards(JwtAuthGuard)
  @Get('users/me')
  getMe(@Req() req: any) {
    return this.authService.getProfile(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('users/me/bank-config')
  updateBankConfig(@Req() req: any, @Body() body: any) {
    return this.authService.updateBankConfig(req.user.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('users/me/qr-image')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 8 * 1024 * 1024 },
    }),
  )
  async uploadCustomQr(
    @Req() req: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const updated = await this.userQrService.uploadAndSanitizeCustomQr(
      req.user.sub,
      file,
    );
    return this.authService.sanitizeUser(updated);
  }

  @Get('public/user-qrs/:fileName')
  serveCustomQr(@Param('fileName') fileName: string, @Res() res: Response) {
    const fullPath = this.userQrService.getCustomQrFilePath(fileName);
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.sendFile(fullPath);
  }

  @UseGuards(JwtAuthGuard)
  @Post('users/me/rotate-webhook-key')
  @HttpCode(HttpStatus.OK)
  rotateWebhookKey(@Req() req: any) {
    return this.authService.rotateUserWebhookKey(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get('billing/quota')
  getBillingQuota(@Req() req: any) {
    return this.authService.getBillingOverview(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Post('billing/upgrade-orders')
  createUpgradeOrder(
    @Req() req: any,
    @Body() body: { targetPlan: 'PRO' | 'STUDIO' },
  ) {
    return this.authService.createUpgradeOrder(req.user.sub, body?.targetPlan);
  }
}
