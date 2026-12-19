import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { AdminService } from './admin.service';
import { AdminFinanceService } from './admin-finance.service';

@Controller('api/admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly adminFinanceService: AdminFinanceService,
  ) {}

  @Get('overview')
  getOverview() {
    return this.adminService.getDashboardOverview();
  }

  @Get('users')
  listUsers(
    @Query('search') search?: string,
    @Query('role') role?: string,
    @Query('planTier') planTier?: string,
    @Query('planSource') planSource?: string,
    @Query('status') status?: string,
  ) {
    return this.adminService.listUsers({
      search,
      role,
      planTier,
      planSource,
      status,
    });
  }

  @Patch('users/:id/plan')
  grantOrUpdatePlan(
    @Req() req: any,
    @Param('id') targetUserId: string,
    @Body()
    body: {
      planTier: 'FREE' | 'PRO' | 'STUDIO';
      durationDays?: number;
      freeRoomsLimit?: number;
      freeAiLimit?: number;
      note?: string;
    },
  ) {
    return this.adminService.grantOrUpdateUserPlan(
      req.user.sub,
      targetUserId,
      body,
    );
  }

  @Patch('users/:id/status')
  updateUserStatus(
    @Req() req: any,
    @Param('id') targetUserId: string,
    @Body()
    body: {
      accountStatus?: 'ACTIVE' | 'SUSPENDED';
      role?: 'USER' | 'ADMIN';
    },
  ) {
    return this.adminService.updateUserStatusOrRole(
      req.user.sub,
      targetUserId,
      body,
    );
  }

  @Post('users/:id/send-password-reset')
  @HttpCode(HttpStatus.OK)
  sendPasswordReset(@Req() req: any, @Param('id') targetUserId: string) {
    const ip =
      (req.headers['x-forwarded-for'] as string) ||
      req.socket?.remoteAddress ||
      '127.0.0.1';
    return this.adminService.sendPasswordResetToUser(targetUserId, ip);
  }

  @Post('users/:id/adjust-balance')
  @HttpCode(HttpStatus.OK)
  adjustBalance(
    @Param('id') targetUserId: string,
    @Body() body: { deltaAmount: number; reason: string },
  ) {
    return this.adminFinanceService.adjustUserBalance(targetUserId, body);
  }

  @Get('finance')
  getFinanceOverview() {
    return this.adminFinanceService.getFinanceOverview();
  }

  @Post('finance/payouts/:id/process')
  @HttpCode(HttpStatus.OK)
  processPayout(
    @Param('id') payoutId: string,
    @Body()
    body: { action: 'APPROVE_PAID' | 'REJECT_REFUND'; adminNote?: string },
  ) {
    return this.adminFinanceService.processPayoutRequest(payoutId, body);
  }

  @Get('referrals')
  getReferralsOverview() {
    return this.adminFinanceService.getReferralsAdminOverview();
  }
}
