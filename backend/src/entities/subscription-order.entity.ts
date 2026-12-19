import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity('subscription_orders')
export class SubscriptionOrder {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'user_id', type: 'varchar', length: 36 })
  userId: string;

  @Column({ name: 'target_plan', type: 'varchar', length: 20 })
  targetPlan: 'PRO' | 'STUDIO';

  @Column({ name: 'upgrade_code', type: 'varchar', length: 24, unique: true })
  upgradeCode: string;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'varchar', length: 20, default: 'PENDING' })
  status: 'PENDING' | 'PAID' | 'CANCELLED';

  @Column({ name: 'order_source', type: 'varchar', length: 24, default: 'SEPAY' })
  orderSource: 'SEPAY' | 'ADMIN_GRANT' | 'COMMISSION_WALLET';

  @Column({ name: 'is_revenue_counted', type: 'boolean', default: true })
  isRevenueCounted: boolean;

  @Column({ name: 'admin_note', type: 'varchar', length: 255, nullable: true })
  adminNote: string | null;

  @Column({ name: 'gateway_tx_id', type: 'varchar', length: 120, nullable: true })
  gatewayTxId: string;

  @Column({ name: 'expires_at', type: 'datetime', nullable: true })
  expiresAt: Date | null;

  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paidAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
