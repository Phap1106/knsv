import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export type NotificationChannelType = 'WEB_PUSH' | 'IN_APP';

@Entity('notification_subscriptions')
export class NotificationSubscription {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'target_role', type: 'varchar', length: 16 })
  targetRole: 'OWNER' | 'CLIENT';

  @Column({ name: 'channel_type', type: 'varchar', length: 20 })
  channelType: NotificationChannelType;

  @Column({ name: 'user_id', type: 'varchar', length: 36, nullable: true })
  userId: string | null;

  @Column({ name: 'deal_id', type: 'varchar', length: 36, nullable: true })
  dealId: string | null;

  @Column({ name: 'participant_key', type: 'varchar', length: 64, nullable: true })
  participantKey: string | null;

  @Column({ name: 'push_endpoint', type: 'text', nullable: true })
  pushEndpoint: string | null;

  @Column({ name: 'push_p256dh', type: 'varchar', length: 255, nullable: true })
  pushP256dh: string | null;

  @Column({ name: 'push_auth', type: 'varchar', length: 120, nullable: true })
  pushAuth: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'last_notified_at', type: 'datetime', nullable: true })
  lastNotifiedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
