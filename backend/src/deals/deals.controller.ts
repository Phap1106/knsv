import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Headers,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OwnerRoomsService } from './owner-rooms.service';
import { GuestPortalService } from './guest-portal.service';
import { RoomChatService } from './room-chat.service';
import { ChangeOrdersService } from './change-orders.service';
import { ClientTrustService } from './client-trust.service';

@Controller('api')
export class DealsController {
  constructor(
    private readonly ownerRoomsService: OwnerRoomsService,
    private readonly guestPortalService: GuestPortalService,
    private readonly roomChatService: RoomChatService,
    private readonly changeOrdersService: ChangeOrdersService,
    private readonly clientTrustService: ClientTrustService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post('deals')
  createDeal(@Req() req: any, @Body() body: any) {
    return this.ownerRoomsService.createDeal(req.user.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('deals')
  listMyDeals(@Req() req: any) {
    return this.ownerRoomsService.listOwnerDeals(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get('deals/:id')
  getMyDeal(@Req() req: any, @Param('id') id: string) {
    return this.ownerRoomsService.getOwnerDealDetail(req.user.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('deals/:id')
  updateMyDeal(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.ownerRoomsService.updateDealBeforeConfirmation(req.user.sub, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('deals/:id/capacity')
  updateCapacity(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { maxParticipants: number },
  ) {
    return this.ownerRoomsService.updateRoomCapacity(
      req.user.sub,
      id,
      body?.maxParticipants,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('deals/:id/participants/:participantId/block')
  @HttpCode(HttpStatus.OK)
  blockParticipant(
    @Req() req: any,
    @Param('id') id: string,
    @Param('participantId') participantId: string,
    @Body() body: { blocked: boolean },
  ) {
    return this.ownerRoomsService.toggleBlockParticipant(
      req.user.sub,
      id,
      participantId,
      body?.blocked ?? true,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('deals/:id/rotate-room-key')
  @HttpCode(HttpStatus.OK)
  rotateRoomKey(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body?: { customPin?: string },
  ) {
    return this.ownerRoomsService.rotateRoomCredentials(req.user.sub, id, body?.customPin);
  }

  @UseGuards(JwtAuthGuard)
  @Post('deals/:id/messages')
  postOwnerMessage(
    @Req() req: any,
    @Param('id') id: string,
    @Body()
    body: {
      content: string;
      addonScopeRequestId?: string;
      replyToMessageId?: string | null;
      autoBotEnabled?: boolean;
    },
  ) {
    return this.roomChatService.postOwnerMessage(req.user.sub, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('deals/:id/scope-check')
  @HttpCode(HttpStatus.OK)
  checkScope(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { clientMessage: string; autoSendToChat?: boolean },
  ) {
    return this.roomChatService.runScopeCheck(
      req.user.sub,
      id,
      body?.clientMessage,
      Boolean(body?.autoSendToChat),
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('deals/:id/change-orders')
  createManualChangeOrder(
    @Req() req: any,
    @Param('id') id: string,
    @Body()
    body: {
      addedDeliverable: string;
      suggestedFee?: number;
      addedDeadlineDays?: number;
      addedFreeRevisions?: number;
      initialStatus?: 'NEGOTIATING' | 'PENDING';
      note?: string;
    },
  ) {
    return this.changeOrdersService.createManualChangeOrder(req.user.sub, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('deals/:id/tasks/:taskId/negotiate')
  setTaskNegotiating(
    @Req() req: any,
    @Param('id') id: string,
    @Param('taskId') taskId: string,
    @Body() body?: { note?: string },
  ) {
    return this.changeOrdersService.setTaskNegotiatingByOwner(
      req.user.sub,
      id,
      taskId,
      body?.note,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch('deals/:id/tasks/:taskId/quote')
  quotePendingTask(
    @Req() req: any,
    @Param('id') id: string,
    @Param('taskId') taskId: string,
    @Body()
    body: {
      addedDeliverable?: string;
      suggestedFee: number;
      addedDeadlineDays?: number;
      addedFreeRevisions?: number;
      note?: string;
    },
  ) {
    return this.changeOrdersService.quotePendingTaskByOwner(
      req.user.sub,
      id,
      taskId,
      body,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch('deals/:id/tasks/:taskId/decline')
  declineOwnerTask(
    @Req() req: any,
    @Param('id') id: string,
    @Param('taskId') taskId: string,
  ) {
    return this.ownerRoomsService.declineTaskByOwner(req.user.sub, id, taskId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('deals/:id/disputes/:disputeId/resolve')
  @HttpCode(HttpStatus.OK)
  resolveDispute(
    @Req() req: any,
    @Param('id') id: string,
    @Param('disputeId') disputeId: string,
    @Body() body: { resolution: 'RESOLVED_FIXED' | 'RESOLVED_REFUNDED'; note?: string },
  ) {
    return this.clientTrustService.resolveDisputeByOwner(
      req.user.sub,
      id,
      disputeId,
      body,
    );
  }

  // ===== CỔNG PHÒNG KHÁCH HÀNG BẢO MẬT HAI CHIỀU =====

  @Get('public/rooms/:roomCode/meta')
  getRoomLobbyMeta(@Param('roomCode') roomCode: string) {
    return this.guestPortalService.getPublicRoomLobbyMeta(roomCode);
  }

  @Post('public/rooms/join')
  @HttpCode(HttpStatus.OK)
  joinRoom(@Body() body: any, @Req() req: any) {
    const ip =
      (req.headers['x-forwarded-for'] as string) ||
      req.socket?.remoteAddress ||
      '127.0.0.1';
    const ua = (req.headers['user-agent'] as string) || 'Browser';
    return this.guestPortalService.joinRoomWithPinOrInvite(body, ip, ua);
  }

  @Get('public/rooms/:roomCode')
  getAuthenticatedRoom(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken?: string,
    @Query('checkin') checkin?: string,
  ) {
    return this.guestPortalService.getAuthenticatedRoomByCode(
      roomCode,
      roomToken,
      checkin === '1' || checkin === 'true',
    );
  }

  @Post('public/rooms/:roomCode/messages')
  postGuestMessage(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken: string | undefined,
    @Body()
    body: {
      content: string;
      replyToMessageId?: string | null;
      autoBotEnabled?: boolean;
    },
  ) {
    return this.guestPortalService.postGuestMessage(
      roomCode,
      roomToken,
      body?.content,
      {
        replyToMessageId: body?.replyToMessageId || null,
        autoBotEnabled: body?.autoBotEnabled,
      },
    );
  }

  @Post('public/rooms/:roomCode/change-requests')
  postClientChangeRequest(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken: string | undefined,
    @Body() body: { requestedTask: string; suggestedBudget?: number; note?: string },
  ) {
    return this.guestPortalService.postClientStructuredChangeRequest(
      roomCode,
      roomToken,
      body,
    );
  }

  @Post('public/rooms/:roomCode/tasks/:taskId/negotiate')
  @HttpCode(HttpStatus.OK)
  negotiateClientTask(
    @Param('roomCode') roomCode: string,
    @Param('taskId') taskId: string,
    @Headers('x-room-token') roomToken: string | undefined,
    @Body() body?: { note?: string },
  ) {
    return this.guestPortalService.negotiateRoomTask(
      roomCode,
      roomToken,
      taskId,
      body?.note,
    );
  }

  @Post('public/rooms/:roomCode/tasks/:taskId/decline')
  @HttpCode(HttpStatus.OK)
  declineClientTask(
    @Param('roomCode') roomCode: string,
    @Param('taskId') taskId: string,
    @Headers('x-room-token') roomToken?: string,
  ) {
    return this.guestPortalService.declineRoomTask(roomCode, roomToken, taskId);
  }

  @Post('public/rooms/:roomCode/confirm')
  @HttpCode(HttpStatus.OK)
  confirmRoom(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken: string | undefined,
    @Req() req: any,
  ) {
    const ip =
      (req.headers['x-forwarded-for'] as string) ||
      req.socket?.remoteAddress ||
      '127.0.0.1';
    const ua = (req.headers['user-agent'] as string) || 'Unknown';
    return this.guestPortalService.confirmRoomAgreement(roomCode, roomToken, ip, ua);
  }

  @Post('public/rooms/:roomCode/accept-preview')
  @HttpCode(HttpStatus.OK)
  acceptPreview(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken?: string,
  ) {
    return this.guestPortalService.acceptRoomDeliverablePreview(roomCode, roomToken);
  }

  @Post('public/rooms/:roomCode/request-revision')
  @HttpCode(HttpStatus.OK)
  requestRevision(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken: string | undefined,
    @Body()
    body: {
      issueType: 'WRONG_DELIVERABLE' | 'CLIENT_REFINEMENT';
      reasonText: string;
    },
  ) {
    return this.guestPortalService.requestRoomRevision(roomCode, roomToken, body);
  }

  @Post('public/rooms/:roomCode/disputes')
  openDispute(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken: string | undefined,
    @Body() body: { reasonText: string },
  ) {
    return this.guestPortalService.openRoomDispute(
      roomCode,
      roomToken,
      body?.reasonText,
    );
  }

  @Get('public/rooms/:roomCode/dispute-dossier')
  getDisputeDossier(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken?: string,
  ) {
    return this.guestPortalService.getRoomDisputeDossier(roomCode, roomToken);
  }

  @Post('public/rooms/:roomCode/notify-transfer')
  @HttpCode(HttpStatus.OK)
  notifyTransfer(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken?: string,
  ) {
    return this.guestPortalService.notifyClientTransferred(roomCode, roomToken);
  }

  @Get('public/deals/:slug')
  resolveLegacySlug(@Param('slug') slug: string) {
    return this.guestPortalService.resolveSlugToRoomMeta(slug);
  }

  @Get('public/addons/:token')
  getPublicAddon(@Param('token') token: string) {
    return this.guestPortalService.getPublicAddon(token);
  }

  @Post('public/addons/:token/approve')
  @HttpCode(HttpStatus.OK)
  approvePublicAddon(@Param('token') token: string) {
    return this.guestPortalService.approvePublicAddon(token);
  }
}
