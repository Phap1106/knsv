import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import { FaceIdCredential } from '../entities/faceid-credential.entity';
import { User } from '../entities/user.entity';
import { Deal } from '../entities/deal.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { AuthService } from './auth.service';
import {
  consumeFaceIdChallenge,
  decodeBase64Flexible,
  importSpkiPublicKey,
  issueFaceIdChallenge,
  verifyWebAuthnAssertionSignature,
} from './faceid-crypto.util';
import {
  computeRoomKeyFingerprint,
  issueRoomGuestToken,
  verifyRoomGuestTokenForDeal,
} from '../deals/room-security.util';

export interface FaceIdEnrollInput {
  challengeId: string;
  webauthnCredentialId: string;
  publicKeySpkiB64: string;
  clientDataJsonB64?: string;
  deviceHint?: string;
}

export interface FaceIdVerifyInput {
  webauthnCredentialId: string;
  challengeId: string;
  authenticatorDataB64: string;
  clientDataJsonB64: string;
  signatureB64: string;
  expectedRoomCode?: string;
}

@Injectable()
export class FaceIdService {
  constructor(
    @InjectRepository(FaceIdCredential)
    private readonly faceRepo: Repository<FaceIdCredential>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(RoomParticipant)
    private readonly participantRepo: Repository<RoomParticipant>,
    private readonly authService: AuthService,
    private readonly jwtService: JwtService,
  ) {}

  createChallenge() {
    return issueFaceIdChallenge();
  }

  private validateWebAuthnRegistration(dto: FaceIdEnrollInput): string {
    const challenge = consumeFaceIdChallenge(dto?.challengeId);
    const credId = String(dto?.webauthnCredentialId || '').trim();
    if (!credId) {
      throw new BadRequestException(
        'Thiết bị chưa trả về mã định danh Passkey / Face ID hợp lệ.',
      );
    }
    importSpkiPublicKey(dto?.publicKeySpkiB64);

    if (dto?.clientDataJsonB64) {
      try {
        const raw = decodeBase64Flexible(dto.clientDataJsonB64).toString('utf8');
        const parsed = JSON.parse(raw) as { type?: string; challenge?: string };
        const expectedB64Url = Buffer.from(challenge, 'utf8').toString(
          'base64url',
        );
        if (
          parsed.type !== 'webauthn.create' ||
          (parsed.challenge !== expectedB64Url && parsed.challenge !== challenge)
        ) {
          throw new Error('Challenge mismatch');
        }
      } catch {
        throw new UnauthorizedException(
          'Phản hồi xác thực sinh trắc học từ thiết bị không khớp phiên hiện tại.',
        );
      }
    }

    return credId.slice(0, 250);
  }

  private assertWebAuthnProof(
    cred: FaceIdCredential,
    dto: FaceIdVerifyInput,
  ): void {
    const challenge = consumeFaceIdChallenge(dto?.challengeId);
    const ok = verifyWebAuthnAssertionSignature({
      publicKeySpkiB64: cred.publicKeySpkiB64,
      expectedChallenge: challenge,
      authenticatorDataB64: String(dto?.authenticatorDataB64 || ''),
      clientDataJsonB64: String(dto?.clientDataJsonB64 || ''),
      signatureB64: String(dto?.signatureB64 || ''),
    });
    if (!ok) {
      throw new UnauthorizedException(
        'Xác thực Face ID / Sinh trắc học trên thiết bị không hợp lệ hoặc đã bị hủy.',
      );
    }
  }

  async listOwnerCredentials(userId: string) {
    const items = await this.faceRepo.find({
      where: { userId, role: 'OWNER', isActive: true },
      order: { createdAt: 'DESC' },
    });
    return items.map((c) => ({
      id: c.id,
      displayLabel: c.displayLabel,
      deviceHint: c.deviceHint,
      webauthnCredentialId: c.webauthnCredentialId,
      lastUsedAt: c.lastUsedAt,
      createdAt: c.createdAt,
    }));
  }

  async revokeOwnerCredential(userId: string, credentialId: string) {
    const cred = await this.faceRepo.findOne({
      where: { id: credentialId, userId, role: 'OWNER' },
    });
    if (!cred) {
      throw new NotFoundException('Không tìm thấy liên kết Passkey / Face ID này.');
    }
    await this.faceRepo.remove(cred);
    return { revoked: true, credentialId };
  }

  async enrollOwnerFaceId(userId: string, dto: FaceIdEnrollInput) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản Freelancer.');
    }
    const webauthnCredId = this.validateWebAuthnRegistration(dto);

    const existing = await this.faceRepo.findOne({
      where: { webauthnCredentialId: webauthnCredId },
    });
    if (existing) {
      await this.faceRepo.remove(existing);
    }

    const displayLabel = (user.brandName || user.fullName || user.email).slice(
      0,
      130,
    );
    const entity = this.faceRepo.create({
      id: crypto.randomUUID(),
      role: 'OWNER',
      userId: user.id,
      dealId: null,
      roomCode: null,
      participantKey: null,
      roomKeyFingerprint: null,
      displayLabel,
      webauthnCredentialId: webauthnCredId,
      publicKeySpkiB64: dto.publicKeySpkiB64.trim(),
      deviceHint: (dto.deviceHint || 'Thiết bị có sẵn Face ID').trim().slice(0, 110),
      isActive: true,
      lastUsedAt: new Date(),
    });
    await this.faceRepo.save(entity);

    return {
      credentialId: entity.id,
      role: 'OWNER' as const,
      displayLabel: entity.displayLabel,
      emailHint: user.email,
      deviceHint: entity.deviceHint,
      webauthnCredentialId: entity.webauthnCredentialId,
    };
  }

  async verifyOwnerFaceId(dto: FaceIdVerifyInput) {
    const webauthnCredId = String(dto?.webauthnCredentialId || '').trim();
    const cred = await this.faceRepo.findOne({
      where: {
        webauthnCredentialId: webauthnCredId,
        role: 'OWNER',
        isActive: true,
      },
    });
    if (!cred || !cred.userId) {
      throw new UnauthorizedException(
        'Thiết bị này chưa được liên kết đăng nhập nhanh hoặc khóa Passkey đã được gỡ.',
      );
    }

    this.assertWebAuthnProof(cred, dto);
    cred.lastUsedAt = new Date();
    await this.faceRepo.save(cred);

    return this.authService.issueSessionForUserId(cred.userId);
  }

  async listClientRoomCredentials(
    roomCode: string,
    roomToken: string | undefined,
  ) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) throw new NotFoundException('Không tìm thấy phòng giao dịch.');
    const guest = await verifyRoomGuestTokenForDeal(
      this.jwtService,
      roomToken,
      deal,
    );

    const items = await this.faceRepo.find({
      where: {
        dealId: deal.id,
        participantKey: guest.participantKey,
        role: 'CLIENT',
        isActive: true,
      },
      order: { createdAt: 'DESC' },
    });
    return items.map((c) => ({
      id: c.id,
      displayLabel: c.displayLabel,
      roomCode: c.roomCode,
      deviceHint: c.deviceHint,
      webauthnCredentialId: c.webauthnCredentialId,
      lastUsedAt: c.lastUsedAt,
      createdAt: c.createdAt,
    }));
  }

  async revokeClientRoomCredential(
    roomCode: string,
    roomToken: string | undefined,
    credentialId: string,
  ) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) throw new NotFoundException('Không tìm thấy phòng giao dịch.');
    const guest = await verifyRoomGuestTokenForDeal(
      this.jwtService,
      roomToken,
      deal,
    );

    const cred = await this.faceRepo.findOne({
      where: {
        id: credentialId,
        dealId: deal.id,
        participantKey: guest.participantKey,
        role: 'CLIENT',
      },
    });
    if (!cred) throw new NotFoundException('Không tìm thấy liên kết Face ID của phòng.');
    await this.faceRepo.remove(cred);
    return { revoked: true, credentialId };
  }

  async enrollClientRoomFaceId(
    roomCode: string,
    roomToken: string | undefined,
    dto: FaceIdEnrollInput,
  ) {
    const cleanCode = String(roomCode || '').replace(/[^0-9]/g, '');
    const deal = await this.dealRepo.findOne({ where: { roomCode: cleanCode } });
    if (!deal) throw new NotFoundException('Không tìm thấy phòng giao dịch.');
    const guest = await verifyRoomGuestTokenForDeal(
      this.jwtService,
      roomToken,
      deal,
    );

    const participant = await this.participantRepo.findOne({
      where: { dealId: deal.id, participantKey: guest.participantKey },
    });
    if (!participant || participant.isBlocked) {
      throw new ForbiddenException(
        'Quyền truy cập phòng của bạn không hợp lệ hoặc đã bị khóa.',
      );
    }

    const webauthnCredId = this.validateWebAuthnRegistration(dto);
    const existingByCred = await this.faceRepo.findOne({
      where: { webauthnCredentialId: webauthnCredId },
    });
    if (existingByCred) {
      await this.faceRepo.remove(existingByCred);
    }

    // Mỗi thành viên trong 1 phòng chỉ giữ khóa mới nhất trên cùng thiết bị để tránh trùng lặp
    const cleanHint = (dto.deviceHint || 'Thiết bị Khách hàng')
      .trim()
      .slice(0, 110);
    const duplicateDeviceCreds = await this.faceRepo.find({
      where: {
        dealId: deal.id,
        participantKey: participant.participantKey,
        role: 'CLIENT',
        deviceHint: cleanHint,
      },
    });
    if (duplicateDeviceCreds.length > 0) {
      await this.faceRepo.remove(duplicateDeviceCreds);
    }

    const displayLabel = `${participant.displayName} · Phòng #${deal.roomCode}`.slice(
      0,
      135,
    );

    const entity = this.faceRepo.create({
      id: crypto.randomUUID(),
      role: 'CLIENT',
      userId: null,
      dealId: deal.id,
      roomCode: deal.roomCode,
      participantKey: participant.participantKey,
      roomKeyFingerprint: computeRoomKeyFingerprint(deal),
      displayLabel,
      webauthnCredentialId: webauthnCredId,
      publicKeySpkiB64: dto.publicKeySpkiB64.trim(),
      deviceHint: (dto.deviceHint || 'Thiết bị Khách hàng').trim().slice(0, 110),
      isActive: true,
      lastUsedAt: new Date(),
    });
    await this.faceRepo.save(entity);

    return {
      credentialId: entity.id,
      role: 'CLIENT' as const,
      roomCode: deal.roomCode,
      dealTitle: deal.title,
      participantKey: participant.participantKey,
      displayName: participant.displayName,
      displayLabel: entity.displayLabel,
      deviceHint: entity.deviceHint,
      webauthnCredentialId: entity.webauthnCredentialId,
    };
  }

  async verifyClientRoomFaceId(dto: FaceIdVerifyInput) {
    const webauthnCredId = String(dto?.webauthnCredentialId || '').trim();
    const cred = await this.faceRepo.findOne({
      where: {
        webauthnCredentialId: webauthnCredId,
        role: 'CLIENT',
        isActive: true,
      },
    });
    if (!cred || !cred.dealId || !cred.participantKey) {
      throw new UnauthorizedException(
        'Thiết bị này chưa lưu mở khóa nhanh cho phòng nào hoặc khóa đã được gỡ.',
      );
    }

    if (dto?.expectedRoomCode) {
      const cleanExpected = String(dto.expectedRoomCode).replace(/[^0-9]/g, '');
      if (cleanExpected && cred.roomCode !== cleanExpected) {
        throw new ForbiddenException(
          `Khóa Face ID này được cấp riêng cho Phòng #${cred.roomCode}, không có quyền mở Phòng #${cleanExpected}.`,
        );
      }
    }

    this.assertWebAuthnProof(cred, dto);

    const deal = await this.dealRepo.findOne({ where: { id: cred.dealId } });
    if (!deal) {
      throw new NotFoundException('Phòng giao dịch này không còn tồn tại.');
    }

    if (cred.roomKeyFingerprint !== computeRoomKeyFingerprint(deal)) {
      throw new UnauthorizedException(
        'Chủ phòng đã làm mới mã PIN bảo mật. Vui lòng nhập PIN mới 1 lần rồi liên kết lại Face ID.',
      );
    }

    const participant = await this.participantRepo.findOne({
      where: { dealId: deal.id, participantKey: cred.participantKey },
    });
    if (!participant || participant.isBlocked) {
      throw new ForbiddenException(
        'Thiết bị này đã bị Chủ phòng tạm khóa quyền tham gia phòng.',
      );
    }

    participant.previousSeenAt = participant.lastSeenAt || new Date();
    participant.lastSeenAt = new Date();
    participant.visitCount = Math.max(1, Number(participant.visitCount || 1)) + 1;
    await this.participantRepo.save(participant);

    cred.lastUsedAt = new Date();
    await this.faceRepo.save(cred);

    const roomAccessToken = issueRoomGuestToken(
      this.jwtService,
      deal,
      participant.participantKey,
      participant.displayName,
    );

    return {
      roomCode: deal.roomCode,
      dealTitle: deal.title,
      roomAccessToken,
      participantKey: participant.participantKey,
      displayName: participant.displayName,
    };
  }
}
