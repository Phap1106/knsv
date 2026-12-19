import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { User } from '../entities/user.entity';
import { SubscriptionOrder } from '../entities/subscription-order.entity';
import { Deal } from '../entities/deal.entity';
import { RoomParticipant } from '../entities/room-participant.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { PaymentTransaction } from '../entities/payment-transaction.entity';
import { DealDispute } from '../entities/deal-dispute.entity';
import { NotificationSubscription } from '../entities/notification-subscription.entity';
import { PaymentClaim } from '../entities/payment-claim.entity';
import { DealReview } from '../entities/deal-review.entity';
import { ReviewAppeal } from '../entities/review-appeal.entity';
import { FaceIdCredential } from '../entities/faceid-credential.entity';
import { PasswordResetToken } from '../entities/password-reset-token.entity';
import { ReferralReward } from '../entities/referral-reward.entity';
import { ReferralPayout } from '../entities/referral-payout.entity';

export const ALL_ENTITIES = [
  User,
  SubscriptionOrder,
  Deal,
  RoomParticipant,
  RoomMessage,
  ScopeRequest,
  DeliverableFile,
  PaymentTransaction,
  DealDispute,
  NotificationSubscription,
  PaymentClaim,
  DealReview,
  ReviewAppeal,
  FaceIdCredential,
  PasswordResetToken,
  ReferralReward,
  ReferralPayout,
];

export const ACTIVE_DB_ENGINE = 'mysql';

export async function resolveDatabaseOptions(): Promise<TypeOrmModuleOptions> {
  const host = process.env.MYSQL_HOST || '127.0.0.1';
  const port = parseInt(process.env.MYSQL_PORT || '3306', 10);
  const username = process.env.MYSQL_USER || 'root';
  const password = process.env.MYSQL_PASSWORD ?? '';
  const database = process.env.MYSQL_DATABASE || 'keochuan_ai';

  console.log(`[MySQL] Kết nối trực tiếp MySQL (${host}:${port}/${database})`);
  return {
    type: 'mysql',
    host,
    port,
    username,
    password,
    database,
    entities: ALL_ENTITIES,
    synchronize: true,
    charset: 'utf8mb4_unicode_ci',
  };
}
