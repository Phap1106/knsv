import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Req,
  Res,
  Headers,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { attachHttpOnlyAuthCookie } from './auth-cookie.util';
import {
  FaceIdService,
  FaceIdEnrollInput,
  FaceIdVerifyInput,
} from './faceid.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('api')
export class FaceIdController {
  constructor(private readonly faceIdService: FaceIdService) {}

  @Post('public/faceid/challenge')
  @HttpCode(HttpStatus.OK)
  createChallenge() {
    return this.faceIdService.createChallenge();
  }

  // ===== LUỒNG FREELANCER (OWNER) =====

  @UseGuards(JwtAuthGuard)
  @Get('faceid/owner/credentials')
  listOwnerCredentials(@Req() req: any) {
    return this.faceIdService.listOwnerCredentials(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Post('faceid/owner/enroll')
  @HttpCode(HttpStatus.OK)
  enrollOwner(@Req() req: any, @Body() body: FaceIdEnrollInput) {
    return this.faceIdService.enrollOwnerFaceId(req.user.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('faceid/owner/credentials/:credentialId')
  revokeOwner(
    @Req() req: any,
    @Param('credentialId') credentialId: string,
  ) {
    return this.faceIdService.revokeOwnerCredential(req.user.sub, credentialId);
  }

  @Post('public/faceid/owner/verify')
  @HttpCode(HttpStatus.OK)
  async verifyOwner(
    @Body() body: FaceIdVerifyInput,
    @Res({ passthrough: true }) res: Response,
  ) {
    const verified = await this.faceIdService.verifyOwnerFaceId(body);
    attachHttpOnlyAuthCookie(res, verified.accessToken, true);
    return verified;
  }

  // ===== LUỒNG KHÁCH HÀNG (CLIENT ROOM) =====

  @Get('public/rooms/:roomCode/faceid/credentials')
  listClientRoomCredentials(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken?: string,
  ) {
    return this.faceIdService.listClientRoomCredentials(roomCode, roomToken);
  }

  @Post('public/rooms/:roomCode/faceid/enroll')
  @HttpCode(HttpStatus.OK)
  enrollClientRoom(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken: string | undefined,
    @Body() body: FaceIdEnrollInput,
  ) {
    return this.faceIdService.enrollClientRoomFaceId(roomCode, roomToken, body);
  }

  @Delete('public/rooms/:roomCode/faceid/credentials/:credentialId')
  revokeClientRoom(
    @Param('roomCode') roomCode: string,
    @Param('credentialId') credentialId: string,
    @Headers('x-room-token') roomToken?: string,
  ) {
    return this.faceIdService.revokeClientRoomCredential(
      roomCode,
      roomToken,
      credentialId,
    );
  }

  @Post('public/faceid/client/verify')
  @HttpCode(HttpStatus.OK)
  verifyClientRoom(@Body() body: FaceIdVerifyInput) {
    return this.faceIdService.verifyClientRoomFaceId(body);
  }
}
