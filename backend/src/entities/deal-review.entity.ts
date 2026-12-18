import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export type DealReviewStatus =
  | 'PUBLISHED'
  | 'UNDER_APPEAL'
  | 'REMOVED_BY_BOT_ARBITRATION'
  | 'PUBLISHED_WITH_VERIFIED_BADGE';

@Entity('deal_reviews')
export class DealReview {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'deal_id', type: 'varchar', length: 36, unique: true })
  dealId: string;

  @Column({ name: 'room_code', type: 'varchar', length: 16 })
  roomCode: string;

  @Column({ name: 'freelancer_user_id', type: 'varchar', length: 36 })
  freelancerUserId: string;

  @Column({ name: 'participant_key', type: 'varchar', length: 64 })
  participantKey: string;

  @Column({ name: 'reviewer_name', type: 'varchar', length: 120 })
  reviewerName: string;

  @Column({ name: 'star_rating', type: 'int' })
  starRating: number;

  @Column({ name: 'quick_tags_json', type: 'simple-json', nullable: true })
  quickTags: string[];

  @Column({ name: 'comment_text', type: 'text' })
  commentText: string;

  @Column({ name: 'image_urls_json', type: 'simple-json', nullable: true })
  imageUrls: string[];

  @Column({ name: 'verified_on_time', type: 'boolean', default: true })
  verifiedOnTime: boolean;

  @Column({ name: 'verified_completed_deliverables', type: 'boolean', default: true })
  verifiedCompletedDeliverables: boolean;

  @Column({ name: 'owner_reply_text', type: 'text', nullable: true })
  ownerReplyText: string | null;

  @Column({
    name: 'review_status',
    type: 'varchar',
    length: 36,
    default: 'PUBLISHED',
  })
  reviewStatus: DealReviewStatus;

  @Column({ name: 'system_verification_note', type: 'varchar', length: 500, nullable: true })
  systemVerificationNote: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
