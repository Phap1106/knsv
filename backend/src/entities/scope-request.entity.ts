import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Deal } from './deal.entity';

export type ScopeVerdict =
  | 'IN_SCOPE'
  | 'REVISION_LIMIT_EXCEEDED'
  | 'OUT_OF_SCOPE'
  | 'MANUAL_CHANGE_ORDER'
  | 'CLIENT_TASK_REQUEST';

@Entity('scope_requests')
export class ScopeRequest {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'deal_id', type: 'varchar', length: 36 })
  dealId: string;

  @Column({ name: 'created_by_role', type: 'varchar', length: 16, default: 'OWNER' })
  createdByRole: 'OWNER' | 'CLIENT';

  @Column({ name: 'creation_mode', type: 'varchar', length: 20, default: 'AI_ASSISTED' })
  creationMode: 'AI_ASSISTED' | 'MANUAL' | 'BOT_TAG';

  @Column({ name: 'client_message', type: 'text' })
  clientMessage: string;

  @Column({ name: 'ai_verdict', type: 'varchar', length: 32 })
  aiVerdict: ScopeVerdict;

  @Column({ name: 'ai_reason', type: 'text' })
  aiReason: string;

  @Column({ name: 'requested_item_summary', type: 'varchar', length: 255, nullable: true })
  requestedItemSummary: string;

  @Column({ name: 'added_deliverable', type: 'varchar', length: 300, nullable: true })
  addedDeliverable: string;

  @Column({ name: 'suggested_fee', type: 'int', default: 0 })
  suggestedFee: number;

  @Column({ name: 'added_deadline_days', type: 'int', default: 0 })
  addedDeadlineDays: number;

  @Column({ name: 'added_free_revisions', type: 'int', default: 0 })
  addedFreeRevisions: number;

  @Column({ name: 'polite_reply_soft', type: 'text' })
  politeReplySoft: string;

  @Column({ name: 'polite_reply_pro', type: 'text' })
  politeReplyPro: string;

  @Column({ name: 'addon_token', type: 'varchar', length: 32, unique: true, nullable: true })
  addonToken: string;

  @Column({ name: 'addon_status', type: 'varchar', length: 24, default: 'PENDING' })
  addonStatus:
    | 'NONE'
    | 'WAITING_FREELANCER'
    | 'NEGOTIATING'
    | 'PENDING'
    | 'CLIENT_REQUESTED'
    | 'APPROVED'
    | 'DECLINED';

  @Column({ name: 'approved_contract_version', type: 'int', nullable: true })
  approvedContractVersion: number;

  @Column({ name: 'approved_at', type: 'datetime', nullable: true })
  approvedAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Deal, (deal) => deal.scopeRequests, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deal_id' })
  deal: Deal;
}
