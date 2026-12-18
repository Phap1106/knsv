import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  Headers,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RoomChatService } from './room-chat.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { Deal } from '../entities/deal.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { verifyRoomGuestTokenForDeal } from './room-security.util';

@Controller('api')
export class ChatExtensionsController {
  constructor(
    private readonly roomChatService: RoomChatService,
    private readonly realtimeGateway: RealtimeGateway,
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(RoomParticipant)
    private readonly participantRepo: Repository<RoomParticipant>,
    private readonly jwtService: JwtService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post('deals/:id/messages/:messageId/convert-to-task')
  @HttpCode(HttpStatus.OK)
  convertOwnerMsgToTask(
    @Req() req: any,
    @Param('id') id: string,
    @Param('messageId') messageId: string,
  ) {
    return this.roomChatService.convertOwnerRoomMessageToTask(
      req.user.sub,
      id,
      messageId,
    );
  }

  @Post('public/rooms/:roomCode/messages/:messageId/convert-to-task')
  @HttpCode(HttpStatus.OK)
  async convertClientMsgToTask(
    @Param('roomCode') roomCode: string,
    @Param('messageId') messageId: string,
    @Headers('x-room-token') roomToken?: string,
  ) {
    const { deal, participant } = await this.verifyClientGuest(roomCode, roomToken);
    return this.roomChatService.convertClientRoomMessageToTask(
      deal,
      participant,
      messageId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('deals/:id/messages/image')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 12 * 1024 * 1024 } }),
  )
  async postOwnerImageMessage(
    @Req() req: any,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() body?: { content?: string },
  ) {
    const attachmentUrl = await this.roomChatService.saveSanitizedChatImage(file);
    return this.roomChatService.postOwnerMessage(req.user.sub, id, {
      content: body?.content || '',
      attachmentUrl,
    });
  }

  @Post('public/rooms/:roomCode/messages/image')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 12 * 1024 * 1024 } }),
  )
  async postClientImageMessage(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken: string | undefined,
    @UploadedFile() file: Express.Multer.File,
    @Body() body?: { content?: string },
  ) {
    const { deal, participant } = await this.verifyClientGuest(roomCode, roomToken);
    const attachmentUrl = await this.roomChatService.saveSanitizedChatImage(file);
    return this.roomChatService.postParticipantMessage(
      deal,
      participant,
      body?.content || '',
      attachmentUrl,
    );
  }

  @Get('public/chat-media/:fileName')
  serveChatImage(
    @Param('fileName') fileName: string,
    @Res() res: Response,
  ) {
    const fullPath = this.roomChatService.getChatMediaFilePath(fileName);
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(fullPath);
  }

  @Get('public/rooms/:roomCode/presence')
  getRoomPresence(@Param('roomCode') roomCode: string) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    return this.realtimeGateway.getRoomPresence(cleanCode);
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
