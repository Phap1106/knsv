import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Deal } from './deal.entity';

@Entity('payment_transactions')
@Index('uq_gateway_tx', ['gateway', 'gatewayTxId'], { unique: true })
export class PaymentTransaction {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'deal_id', type: 'varchar', length: 36 })
  dealId: string;

  @Column({ type: 'varchar', length: 24 })
  gateway: 'SEPAY' | 'PAYOS' | 'DEMO';

  @Column({ name: 'gateway_tx_id', type: 'varchar', length: 120 })
  gatewayTxId: string;

  @Column({ type: 'int' })
  amount: number;

  @Column({ name: 'transfer_content', type: 'varchar', length: 255 })
  transferContent: string;

  @Column({ name: 'bank_brand', type: 'varchar', length: 50, nullable: true })
  bankBrand: string;

  @Column({ name: 'raw_webhook_json', type: 'text' })
  rawWebhookJson: string;

  @CreateDateColumn({ name: 'processed_at' })
  processedAt: Date;

  @ManyToOne(() => Deal, (deal) => deal.transactions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deal_id' })
  deal: Deal;
}
