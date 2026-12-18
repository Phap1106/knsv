import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export type FaceIdActorRole = 'OWNER' | 'CLIENT';

/**
 * Lưu khóa công khai chuẩn W3C WebAuthn / Passkey từ Secure Enclave của thiết bị.
 * Tuyệt đối KHÔNG thu thập hay lưu bất kỳ ảnh hoặc dữ liệu sinh trắc học nào của người dùng.
 */
@Entity('faceid_credentials')
@Index('uq_webauthn_cred_id', ['webauthnCredentialId'], { unique: true })
@Index('idx_faceid_user_role', ['userId', 'role'])
@Index('idx_faceid_deal_participant', ['dealId', 'participantKey'])
export class FaceIdCredential {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ type: 'varchar', length: 16 })
  role: FaceIdActorRole;

  @Column({ name: 'user_id', type: 'varchar', length: 36, nullable: true })
  userId: string | null;

  @Column({ name: 'deal_id', type: 'varchar', length: 36, nullable: true })
  dealId: string | null;

  @Column({ name: 'room_code', type: 'varchar', length: 16, nullable: true })
  roomCode: string | null;

  @Column({ name: 'participant_key', type: 'varchar', length: 64, nullable: true })
  participantKey: string | null;

  @Column({ name: 'room_key_fp', type: 'varchar', length: 32, nullable: true })
  roomKeyFingerprint: string | null;

  @Column({ name: 'display_label', type: 'varchar', length: 140 })
  displayLabel: string;

  @Column({ name: 'webauthn_cred_id', type: 'varchar', length: 255 })
  webauthnCredentialId: string;

  @Column({ name: 'public_key_spki_b64', type: 'text' })
  publicKeySpkiB64: string;

  @Column({ name: 'device_hint', type: 'varchar', length: 120, nullable: true })
  deviceHint: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'last_used_at', type: 'datetime', nullable: true })
  lastUsedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
