import {
  Controller,
  Post,
  Body,
  Headers,
  Param,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { PaymentsService, SePayWebhookPayload } from './payments.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('api')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('webhooks/sepay/u/:userWebhookKey')
  @HttpCode(HttpStatus.OK)
  async handlePersonalSepayWebhook(
    @Param('userWebhookKey') userWebhookKey: string,
    @Body() payload: SePayWebhookPayload,
    @Headers('authorization') authHeader?: string,
  ) {
    return this.paymentsService.handlePersonalSepayWebhook(
      userWebhookKey,
      payload,
      authHeader,
    );
  }

  @Post('webhooks/sepay')
  @HttpCode(HttpStatus.OK)
  async handleGlobalSepayWebhook(
    @Body() payload: SePayWebhookPayload,
    @Headers('authorization') authHeader?: string,
  ) {
    return this.paymentsService.handleGlobalSepayWebhook(payload, authHeader);
  }

  @UseGuards(JwtAuthGuard)
  @Post('deals/:id/confirm-bank-receipt')
  @HttpCode(HttpStatus.OK)
  async confirmDirectReceipt(
    @Req() req: any,
    @Param('id') dealId: string,
    @Body() body?: { amount?: number; bankReference?: string },
  ) {
    return this.paymentsService.confirmDirectBankReceiptByOwner(
      req.user.sub,
      dealId,
      body?.amount,
      body?.bankReference,
    );
  }
}
