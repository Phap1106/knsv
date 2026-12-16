import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Deal } from './deal.entity';

export type DisputeIssueType =
  | 'WRONG_DELIVERABLE'
  | 'CLIENT_REFINEMENT'
  | 'POST_PAYMENT_DISPUTE';

@Entity('deal_disputes')
export class DealDispute {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'deal_id', type: 'varchar', length: 36 })
  dealId: string;

  @Column({ name: 'reporter_name', type: 'varchar', length: 120 })
  reporterName: string;

  @Column({ name: 'issue_type', type: 'varchar', length: 32 })
  issueType: DisputeIssueType;

  @Column({ name: 'reason_text', type: 'text' })
  reasonText: string;

  @Column({ type: 'varchar', length: 24, default: 'OPEN' })
  status: 'OPEN' | 'RESOLVED_FIXED' | 'RESOLVED_REFUNDED';

  @Column({ name: 'resolution_note', type: 'text', nullable: true })
  resolutionNote: string;

  @Column({ name: 'resolved_at', type: 'datetime', nullable: true })
  resolvedAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Deal, (deal) => deal.disputes, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deal_id' })
  deal: Deal;
}
