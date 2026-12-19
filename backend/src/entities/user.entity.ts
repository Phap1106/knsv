import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { Deal } from './deal.entity';

@Entity('users')
export class User {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ type: 'varchar', length: 191, unique: true })
  email: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash: string;

  @Column({ name: 'full_name', type: 'varchar', length: 120 })
  fullName: string;

  @Column({ name: 'brand_name', type: 'varchar', length: 120, nullable: true })
  brandName: string;

  @Column({ type: 'varchar', length: 16, default: 'USER' })
  role: 'USER' | 'ADMIN';

  @Column({ name: 'account_status', type: 'varchar', length: 20, default: 'ACTIVE' })
  accountStatus: 'ACTIVE' | 'SUSPENDED';

  @Column({ name: 'session_version', type: 'int', default: 1 })
  sessionVersion: number;

  @Column({ name: 'plan_tier', type: 'varchar', length: 20, default: 'FREE' })
  planTier: 'FREE' | 'PRO' | 'STUDIO';

  @Column({ name: 'plan_source', type: 'varchar', length: 24, default: 'DEFAULT' })
  planSource: 'DEFAULT' | 'PAID' | 'ADMIN_GRANT' | 'REFERRAL_REWARD';

  @Column({ name: 'plan_grant_note', type: 'varchar', length: 255, nullable: true })
  planGrantNote: string | null;

  @Column({ name: 'plan_expires_at', type: 'datetime', nullable: true })
  planExpiresAt: Date;

  @Column({ name: 'free_rooms_limit', type: 'int', default: 2 })
  freeRoomsLimit: number;

  @Column({ name: 'rooms_created_count', type: 'int', default: 0 })
  roomsCreatedCount: number;

  @Column({ name: 'free_ai_limit', type: 'int', default: 5 })
  freeAiLimit: number;

  @Column({ name: 'ai_calls_used_count', type: 'int', default: 0 })
  aiCallsUsedCount: number;

  @Column({ name: 'bank_bin', type: 'varchar', length: 20, nullable: true })
  bankBin: string;

  @Column({ name: 'bank_short_name', type: 'varchar', length: 50, nullable: true })
  bankShortName: string;

  @Column({ name: 'bank_account_no', type: 'varchar', length: 50, nullable: true })
  bankAccountNo: string;

  @Column({ name: 'bank_account_name', type: 'varchar', length: 120, nullable: true })
  bankAccountName: string;

  @Column({
    name: 'payment_qr_mode',
    type: 'varchar',
    length: 24,
    default: 'DYNAMIC_VIETQR',
  })
  paymentQrMode: 'DYNAMIC_VIETQR' | 'UPLOADED_QR';

  @Column({ name: 'custom_qr_file_name', type: 'varchar', length: 255, nullable: true })
  customQrFileName: string;

  @Column({ name: 'payment_note', type: 'varchar', length: 255, nullable: true })
  paymentNote: string;

  @Column({ name: 'completed_deals_count', type: 'int', default: 0 })
  completedDealsCount: number;

  @Column({ name: 'open_disputes_count', type: 'int', default: 0 })
  openDisputesCount: number;

  @Column({
    name: 'rating_avg',
    type: 'decimal',
    precision: 3,
    scale: 2,
    default: 0,
    transformer: {
      to: (val: number) => Number(val || 0),
      from: (val: string | number) => Number(val || 0),
    },
  })
  ratingAvg: number;

  @Column({ name: 'rating_count', type: 'int', default: 0 })
  ratingCount: number;

  @Column({ name: 'sla_late_confirm_count', type: 'int', default: 0 })
  slaLateConfirmCount: number;

  @Column({ name: 'user_webhook_key', type: 'varchar', length: 64, unique: true })
  userWebhookKey: string;

  @Column({ name: 'sepay_api_token', type: 'varchar', length: 191, nullable: true })
  sepayApiToken: string;

  @Column({ name: 'referral_code', type: 'varchar', length: 24, unique: true, nullable: true })
  referralCode: string | null;

  @Column({ name: 'referred_by_user_id', type: 'varchar', length: 36, nullable: true })
  referredByUserId: string | null;

  @Column({ name: 'signup_ip', type: 'varchar', length: 64, nullable: true })
  signupIp: string | null;

  @Column({ name: 'commission_balance', type: 'int', default: 0 })
  commissionBalance: number;

  @Column({ name: 'total_commission_earned', type: 'int', default: 0 })
  totalCommissionEarned: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => Deal, (deal) => deal.user)
  deals: Deal[];
}
