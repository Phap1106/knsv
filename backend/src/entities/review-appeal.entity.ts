import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export interface AppealChatTurn {
  role: 'FREELANCER' | 'BOT_ARBITRATOR';
  content: string;
  createdAt: string;
}

export type ReviewArbitrationStatus =
  | 'CHATTING'
  | 'UPHELD_REVIEW_REMOVED'
  | 'REJECTED_REVIEW_KEPT'
  | 'PARTIAL_BADGE_ATTACHED';

@Entity('review_appeals')
export class ReviewAppeal {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'review_id', type: 'varchar', length: 36, unique: true })
  reviewId: string;

  @Column({ name: 'deal_id', type: 'varchar', length: 36 })
  dealId: string;

  @Column({ name: 'freelancer_user_id', type: 'varchar', length: 36 })
  freelancerUserId: string;

  @Column({ name: 'appeal_reason', type: 'text' })
  appealReason: string;

  @Column({ name: 'chat_transcript_json', type: 'simple-json' })
  chatTranscript: AppealChatTurn[];

  @Column({ name: 'immutable_facts_json', type: 'simple-json' })
  immutableFacts: Record<string, any>;

  @Column({
    name: 'arbitration_status',
    type: 'varchar',
    length: 32,
    default: 'CHATTING',
  })
  arbitrationStatus: ReviewArbitrationStatus;

  @Column({ name: 'bot_verdict_summary', type: 'text', nullable: true })
  botVerdictSummary: string | null;

  @Column({ name: 'resolved_at', type: 'datetime', nullable: true })
  resolvedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
