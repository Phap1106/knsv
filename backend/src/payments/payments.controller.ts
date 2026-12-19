import {
  Controller,
  Post,
  Get,
  Body,
  Headers,
  Param,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PaymentsService, SePayWebhookPayload } from './payments.service';
import { PaymentReconciliationService } from './payment-reconciliation.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('api')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly reconciliationService: PaymentReconciliationService,
  ) {}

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
    @Body() payload: any,
    @Headers('authorization') authHeader?: string,
    @Headers('x-secret-key') xSecretKey?: string,
  ) {
    return this.paymentsService.handleGlobalSepayWebhook(
      payload,
      authHeader,
      xSecretKey,
    );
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

  @Post('public/rooms/:roomCode/payment-claims')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('receipt', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  async submitPaymentClaim(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken: string | undefined,
    @Body()
    body?: {
      claimedAmount?: number;
      bankRefCode?: string;
      senderBankName?: string;
      transferNoteRaw?: string;
      recipientAccountInReceipt?: string;
    },
    @UploadedFile() receiptFile?: Express.Multer.File,
  ) {
    return this.reconciliationService.submitClientPaymentClaim(
      roomCode,
      roomToken,
      body || {},
      receiptFile,
    );
  }

  @Get('public/rooms/:roomCode/payment-claims/latest')
  async getLatestRoomPaymentClaim(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken?: string,
    @Headers('authorization') authHeader?: string,
  ) {
    return this.reconciliationService.getLatestClaimStatusForRoom(
      roomCode,
      roomToken,
      authHeader,
    );
  }
}
