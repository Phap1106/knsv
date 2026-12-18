import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Headers,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SmartNotificationService } from './smart-notification.service';
import { Deal } from '../entities/deal.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { verifyRoomGuestTokenForDeal } from '../deals/room-security.util';

@Controller('api')
export class NotificationsController {
  constructor(
    private readonly notifyService: SmartNotificationService,
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(RoomParticipant)
    private readonly participantRepo: Repository<RoomParticipant>,
    private readonly jwtService: JwtService,
  ) {}

  @Get('public/notifications/vapid-public-key')
  getVapidKey() {
    return this.notifyService.getVapidPublicKey();
  }

  @UseGuards(JwtAuthGuard)
  @Get('notifications/owner/status')
  getOwnerStatus(@Req() req: any) {
    return this.notifyService.getSubscriptionStatus({
      targetRole: 'OWNER',
      userId: req.user.sub,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Post('notifications/owner/subscribe')
  @HttpCode(HttpStatus.OK)
  subscribeOwner(
    @Req() req: any,
    @Body()
    body: {
      channelType?: 'WEB_PUSH' | 'IN_APP';
      pushSubscription?: any;
    },
  ) {
    return this.notifyService.registerSubscription({
      targetRole: 'OWNER',
      userId: req.user.sub,
      channelType: body?.channelType === 'WEB_PUSH' ? 'WEB_PUSH' : 'IN_APP',
      pushSubscription: body?.pushSubscription,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Post('notifications/owner/read-all')
  @HttpCode(HttpStatus.OK)
  markOwnerRead(@Req() req: any) {
    return this.notifyService.markFeedRead('OWNER', req.user.sub);
  }

  @Get('public/rooms/:roomCode/notifications/status')
  async getClientStatus(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken?: string,
  ) {
    const { deal } = await this.verifyClientGuest(roomCode, roomToken);
    return this.notifyService.getSubscriptionStatus({
      targetRole: 'CLIENT',
      dealId: deal.id,
      roomCode: deal.roomCode,
    });
  }

  @Post('public/rooms/:roomCode/notifications/subscribe')
  @HttpCode(HttpStatus.OK)
  async subscribeClient(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken: string | undefined,
    @Body()
    body: {
      channelType?: 'WEB_PUSH' | 'IN_APP';
      pushSubscription?: any;
    },
  ) {
    const { deal, participant } = await this.verifyClientGuest(
      roomCode,
      roomToken,
    );
    return this.notifyService.registerSubscription({
      targetRole: 'CLIENT',
      dealId: deal.id,
      participantKey: participant.participantKey,
      channelType: body?.channelType === 'WEB_PUSH' ? 'WEB_PUSH' : 'IN_APP',
      pushSubscription: body?.pushSubscription,
    });
  }

  @Post('public/rooms/:roomCode/notifications/read-all')
  @HttpCode(HttpStatus.OK)
  async markClientRead(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken?: string,
  ) {
    const { deal } = await this.verifyClientGuest(roomCode, roomToken);
    return this.notifyService.markFeedRead('CLIENT', deal.roomCode);
  }

  private async verifyClientGuest(roomCode: string, roomToken?: string) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) throw new NotFoundException('Không tìm thấy Phòng giao dịch');
    const guest = await verifyRoomGuestTokenForDeal(
      this.jwtService,
      roomToken,
      deal,
    );
    const participant = await this.participantRepo.findOne({
      where: { dealId: deal.id, participantKey: guest.participantKey },
    });
    if (!participant || participant.isBlocked) {
      throw new ForbiddenException('Quyền tham gia phòng đã bị khóa');
    }
    return { deal, participant };
  }
}
