import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ReferralsService } from './referrals.service';

@Controller('api')
export class ReferralsController {
  constructor(private readonly referralsService: ReferralsService) {}

  @Get('public/referrals/validate/:code')
  validateReferralCode(@Param('code') code: string) {
    return this.referralsService.validatePublicReferralCode(code);
  }

  @UseGuards(JwtAuthGuard)
  @Get('referrals/me')
  getMyReferrals(@Req() req: any) {
    return this.referralsService.getUserReferralOverview(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Post('referrals/redeem-plan')
  @HttpCode(HttpStatus.OK)
  redeemPlan(
    @Req() req: any,
    @Body() body: { targetPlan: 'PRO' | 'STUDIO' },
  ) {
    return this.referralsService.redeemCommissionForPlan(
      req.user.sub,
      body?.targetPlan,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('referrals/withdraw')
  @HttpCode(HttpStatus.OK)
  requestWithdrawal(@Req() req: any, @Body() body: { amount: number }) {
    return this.referralsService.requestBankWithdrawal(
      req.user.sub,
      body?.amount,
    );
  }
}
