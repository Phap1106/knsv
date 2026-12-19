import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('referral_payouts')
export class ReferralPayout {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Index('idx_ref_payout_user')
  @Column({ name: 'user_id', type: 'varchar', length: 36 })
  userId: string;

  @Column({ name: 'payout_type', type: 'varchar', length: 24, default: 'BANK_WITHDRAWAL' })
  payoutType: 'BANK_WITHDRAWAL' | 'PLAN_REDEMPTION';

  @Column({ type: 'int' })
  amount: number;

  @Column({ name: 'bank_bin', type: 'varchar', length: 20, nullable: true })
  bankBin: string | null;

  @Column({ name: 'bank_short_name', type: 'varchar', length: 50, nullable: true })
  bankShortName: string | null;

  @Column({ name: 'bank_account_no', type: 'varchar', length: 50, nullable: true })
  bankAccountNo: string | null;

  @Column({ name: 'bank_account_name', type: 'varchar', length: 120, nullable: true })
  bankAccountName: string | null;

  @Column({ type: 'varchar', length: 20, default: 'PENDING' })
  status: 'PENDING' | 'PAID' | 'REJECTED';

  @Column({ name: 'admin_note', type: 'varchar', length: 255, nullable: true })
  adminNote: string | null;

  @Column({ name: 'processed_at', type: 'datetime', nullable: true })
  processedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
