import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';
import { ScopeRequest } from './scope-request.entity';
import { DeliverableFile } from './deliverable-file.entity';
import { PaymentTransaction } from './payment-transaction.entity';
import { RoomParticipant } from './room-participant.entity';
import { RoomMessage } from './room-message.entity';
import { DealDispute } from './deal-dispute.entity';

export type DealStatus =
  | 'DRAFT'
  | 'WAITING_CONFIRM'
  | 'IN_PROGRESS'
  | 'DELIVERED_LOCKED'
  | 'REVISION_REQUESTED'
  | 'COMPLETED_UNLOCKED'
  | 'DISPUTED'
  | 'CANCELLED';

@Entity('deals')
export class Deal {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'user_id', type: 'varchar', length: 36 })
  userId: string;

  @Column({ name: 'room_code', type: 'varchar', length: 16, unique: true })
  roomCode: string;

  @Column({ name: 'room_pin_hash', type: 'varchar', length: 255 })
  roomPinHash: string;

  @Column({ name: 'room_pin_cipher', type: 'varchar', length: 255 })
  roomPinCipher: string;

  @Column({ name: 'invite_token', type: 'varchar', length: 64, unique: true })
  inviteToken: string;

  @Column({ name: 'max_participants', type: 'int', default: 2 })
  maxParticipants: number;

  @Column({ name: 'public_slug', type: 'varchar', length: 32, unique: true })
  publicSlug: string;

  @Column({ name: 'payment_code', type: 'varchar', length: 24, unique: true })
  paymentCode: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ name: 'client_name', type: 'varchar', length: 120 })
  clientName: string;

  @Column({ name: 'client_contact', type: 'varchar', length: 120, nullable: true })
  clientContact: string;

  @Column({ name: 'raw_brief_text', type: 'text', nullable: true })
  rawBriefText: string;

  @Column({ name: 'deliverables_json', type: 'simple-json' })
  deliverables: string[];

  @Column({ name: 'out_of_scope_json', type: 'simple-json', nullable: true })
  outOfScope: string[];

  @Column({ name: 'max_free_revisions', type: 'int', default: 2 })
  maxFreeRevisions: number;

  @Column({ name: 'used_revisions', type: 'int', default: 0 })
  usedRevisions: number;

  @Column({ name: 'extra_revision_fee', type: 'int', default: 100000 })
  extraRevisionFee: number;

  @Column({ name: 'base_amount', type: 'int' })
  baseAmount: number;

  @Column({ name: 'extra_amount', type: 'int', default: 0 })
  extraAmount: number;

  @Column({ name: 'deposit_amount', type: 'int', default: 0 })
  depositAmount: number;

  @Column({ name: 'paid_amount', type: 'int', default: 0 })
  paidAmount: number;

  @Column({ name: 'deadline_days', type: 'int', default: 3 })
  deadlineDays: number;

  @Column({ name: 'deal_status', type: 'varchar', length: 32, default: 'WAITING_CONFIRM' })
  dealStatus: DealStatus;

  @Column({ name: 'agreement_version', type: 'int', default: 1 })
  agreementVersion: number;

  @Column({ name: 'agreement_hash', type: 'varchar', length: 64, nullable: true })
  agreementHash: string;

  @Column({ name: 'client_confirmed_at', type: 'datetime', nullable: true })
  clientConfirmedAt: Date;

  @Column({ name: 'client_confirm_ip', type: 'varchar', length: 64, nullable: true })
  clientConfirmIp: string;

  @Column({ name: 'client_confirm_ua', type: 'varchar', length: 255, nullable: true })
  clientConfirmUa: string;

  @Column({ name: 'preview_accepted_at', type: 'datetime', nullable: true })
  previewAcceptedAt: Date;

  @Column({ name: 'client_transfer_notified_at', type: 'datetime', nullable: true })
  clientTransferNotifiedAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => User, (user) => user.deals, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @OneToMany(() => ScopeRequest, (sr) => sr.deal)
  scopeRequests: ScopeRequest[];

  @OneToMany(() => DeliverableFile, (df) => df.deal)
  files: DeliverableFile[];

  @OneToMany(() => PaymentTransaction, (pt) => pt.deal)
  transactions: PaymentTransaction[];

  @OneToMany(() => RoomParticipant, (rp) => rp.deal)
  participants: RoomParticipant[];

  @OneToMany(() => RoomMessage, (rm) => rm.deal)
  messages: RoomMessage[];

  @OneToMany(() => DealDispute, (dd) => dd.deal)
  disputes: DealDispute[];
}
