import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Deal } from './deal.entity';

@Entity('room_messages')
export class RoomMessage {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'deal_id', type: 'varchar', length: 36 })
  dealId: string;

  @Column({ name: 'sender_role', type: 'varchar', length: 24 })
  senderRole: 'OWNER' | 'CLIENT' | 'BOT' | 'SYSTEM';

  @Column({ name: 'sender_name', type: 'varchar', length: 120 })
  senderName: string;

  @Column({ name: 'message_type', type: 'varchar', length: 24, default: 'TEXT' })
  messageType: 'TEXT' | 'ADDON_PROPOSAL' | 'BOT_TASK_CAPTURED' | 'SYSTEM_EVENT';

  @Column({ type: 'text' })
  content: string;

  @Column({ name: 'addon_scope_request_id', type: 'varchar', length: 36, nullable: true })
  addonScopeRequestId: string;

  @Column({ name: 'attachment_url', type: 'varchar', length: 300, nullable: true })
  attachmentUrl: string | null;

  @Column({ name: 'reply_to_message_id', type: 'varchar', length: 36, nullable: true })
  replyToMessageId: string | null;

  @Column({ name: 'bot_trigger_mode', type: 'varchar', length: 24, nullable: true })
  botTriggerMode: 'MENTION' | 'REPLY' | 'AUTO' | 'PROACTIVE' | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Deal, (deal) => deal.messages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deal_id' })
  deal: Deal;
}
