import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('referral_rewards')
export class ReferralReward {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Index('idx_ref_reward_referrer')
  @Column({ name: 'referrer_user_id', type: 'varchar', length: 36 })
  referrerUserId: string;

  @Index('idx_ref_reward_referred')
  @Column({ name: 'referred_user_id', type: 'varchar', length: 36 })
  referredUserId: string;

  @Column({ name: 'referred_email_masked', type: 'varchar', length: 191 })
  referredEmailMasked: string;

  @Column({ name: 'referred_name', type: 'varchar', length: 120 })
  referredName: string;

  @Column({ name: 'event_type', type: 'varchar', length: 24 })
  eventType: 'SIGNUP_BONUS' | 'PAID_COMMISSION';

  @Column({ name: 'source_order_code', type: 'varchar', length: 24, nullable: true })
  sourceOrderCode: string | null;

  @Column({ name: 'order_amount', type: 'int', default: 0 })
  orderAmount: number;

  @Column({ name: 'commission_amount', type: 'int', default: 0 })
  commissionAmount: number;

  @Column({ name: 'bonus_ai_granted', type: 'int', default: 0 })
  bonusAiGranted: number;

  @Column({ type: 'varchar', length: 32, default: 'CREDITED' })
  status: 'CREDITED' | 'FLAGGED_SELF_REFERRAL';

  @Column({ name: 'fraud_reason', type: 'varchar', length: 191, nullable: true })
  fraudReason: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
