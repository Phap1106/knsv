import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Headers,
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
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Response } from 'express';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { AuthService } from './auth.service';
import {
  attachHttpOnlyAuthCookie,
  clearHttpOnlyAuthCookie,
  extractRequestAuthToken,
  getJwtSigningSecret,
  verifyJwtAndActiveDbUser,
} from './auth-cookie.util';
import { UserQrService } from './user-qr.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { HumanGuardService } from './human-guard.service';
import { PasswordResetService } from './password-reset.service';
import { SePayPgService } from '../payments/sepay-pg.service';

@Controller('api')
export class AuthController {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly authService: AuthService,
    private readonly userQrService: UserQrService,
    private readonly humanGuardService: HumanGuardService,
    private readonly passwordResetService: PasswordResetService,
    private readonly sePayPgService: SePayPgService,
  ) {}

  private extractIp(req: any): string {
    return (
      (req?.headers?.['x-forwarded-for'] as string) ||
      req?.socket?.remoteAddress ||
      '127.0.0.1'
    );
  }

  private extractCiToken(req: any): string {
    return String(req?.headers?.['x-pactvault-ci-token'] || '').trim();
  }

  @Get('auth/human-challenge')
  getHumanChallenge(
    @Req() req: any,
    @Headers('x-human-trust') trustHeader?: string,
  ) {
    return this.humanGuardService.createOrSkipChallenge(
      this.extractIp(req),
      trustHeader,
    );
  }

  @Post('auth/register')
  async register(
    @Body() body: any,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const created = await this.authService.register(
      body,
      this.extractIp(req),
      this.extractCiToken(req),
    );
    attachHttpOnlyAuthCookie(res, created.accessToken, true);
    return created;
  }

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: any,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const loggedIn = await this.authService.login(
      body,
      this.extractIp(req),
      this.extractCiToken(req),
    );
    attachHttpOnlyAuthCookie(
      res,
      loggedIn.accessToken,
      body?.rememberMe !== false,
    );
    return loggedIn;
  }

  @Get('auth/session')
  async inspectSession(
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
      const token = extractRequestAuthToken(req, true);
      if (!token) {
        return { authenticated: false, user: null };
      }
      const { dbUser } = await verifyJwtAndActiveDbUser(
        this.jwtService,
        this.userRepo,
        token,
      );
      return {
        authenticated: true,
        user: this.authService.sanitizeUser(dbUser),
      };
    } catch {
      clearHttpOnlyAuthCookie(res);
      return { authenticated: false, user: null };
    }
  }

  @Post('auth/forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() body: any, @Req() req: any) {
    const ip = this.extractIp(req);
    const { humanTrustToken } =
      this.humanGuardService.verifyHumanGuardOrThrow(
        ip,
        body || {},
        this.extractCiToken(req),
      );
    const res = await this.passwordResetService.requestPublicPasswordReset(
      body?.email,
      ip,
    );
    return { ...res, humanTrustToken };
  }

  @Post('auth/reset-password/validate')
  @HttpCode(HttpStatus.OK)
  validateResetLink(@Body() body: { token?: string }, @Req() req: any) {
    return this.passwordResetService.validateResetLinkToken(
      body?.token,
      this.extractIp(req),
    );
  }

  @Post('auth/reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body() body: any,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.passwordResetService.confirmPasswordReset(
      body || {},
      this.extractIp(req),
    );
    clearHttpOnlyAuthCookie(res);
    return result;
  }

  @Post('auth/logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    try {
      const token = extractRequestAuthToken(req, false);
      if (token) {
        const payload = await this.jwtService.verifyAsync(token, {
          secret: getJwtSigningSecret(),
        });
        if (payload?.sub) {
          await this.authService.logout(payload.sub);
        }
      }
    } catch {
      // Token may already be expired; still clear HttpOnly cookie below
    }
    clearHttpOnlyAuthCookie(res);
    return { loggedOut: true };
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
  async getBillingQuota(@Req() req: any) {
    const overview = await this.authService.getBillingOverview(req.user.sub);
    return {
      ...overview,
      sepayPgEnabled: Boolean(
        process.env.SEPAY_PG_MERCHANT_ID?.trim() &&
          process.env.SEPAY_PG_SECRET_KEY?.trim(),
      ),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('billing/upgrade-orders')
  async createUpgradeOrder(
    @Req() req: any,
    @Body() body: { targetPlan: 'PRO' | 'STUDIO'; returnPath?: string },
  ) {
    const created = await this.authService.createUpgradeOrder(
      req.user.sub,
      body?.targetPlan,
    );
    const sepayPg = this.sePayPgService.buildCheckoutForOrder(
      created.order,
      body?.returnPath,
    );
    return {
      ...created,
      sepayPg,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('billing/upgrade-orders/:upgradeCode/checkout')
  @HttpCode(HttpStatus.OK)
  initExistingUpgradeOrderCheckout(
    @Req() req: any,
    @Param('upgradeCode') upgradeCode: string,
    @Body() body?: { returnPath?: string },
  ) {
    return this.sePayPgService.initCheckoutByOrderCode(
      req.user.sub,
      upgradeCode,
      body?.returnPath,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('billing/upgrade-orders/:upgradeCode/cancel')
  @HttpCode(HttpStatus.OK)
  cancelPendingUpgradeOrder(
    @Req() req: any,
    @Param('upgradeCode') upgradeCode: string,
  ) {
    return this.sePayPgService.cancelPendingOrderByUser(
      req.user.sub,
      upgradeCode,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('billing/upgrade-orders/sync')
  @HttpCode(HttpStatus.OK)
  syncUpgradeOrderStatus(
    @Req() req: any,
    @Body()
    body?: {
      upgradeCode?: string;
      transferCode?: string;
      callbackHint?: string;
    },
  ) {
    return this.sePayPgService.syncUpgradeOrderByCodeOrTransferRef(
      req.user.sub,
      body || {},
    );
  }
}
