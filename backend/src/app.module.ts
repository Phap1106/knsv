import { Module, Controller, Get } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import {
  ALL_ENTITIES,
  resolveDatabaseOptions,
  ACTIVE_DB_ENGINE,
} from './database/database.config';
import { AuthService } from './auth/auth.service';
import { UserQrService } from './auth/user-qr.service';
import { AuthController } from './auth/auth.controller';
import { FaceIdService } from './auth/faceid.service';
import { FaceIdController } from './auth/faceid.controller';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { AdminGuard } from './auth/admin.guard';
import { AdminBootstrapService } from './auth/admin-bootstrap.service';
import { HumanGuardService } from './auth/human-guard.service';
import { EmailDeliveryService } from './auth/email-delivery.service';
import { PasswordResetService } from './auth/password-reset.service';
import { ReferralsService } from './referrals/referrals.service';
import { ReferralsController } from './referrals/referrals.controller';
import { AdminService } from './admin/admin.service';
import { AdminFinanceService } from './admin/admin-finance.service';
import { AdminController } from './admin/admin.controller';
import { AiService } from './ai/ai.service';
import { AiController } from './ai/ai.controller';
import { getPublicAiConfigSummary } from './ai/ai.config';
import { OwnerRoomsService } from './deals/owner-rooms.service';
import { GuestPortalService } from './deals/guest-portal.service';
import { RoomChatService } from './deals/room-chat.service';
import { BotTaskTriageService } from './deals/bot-task-triage.service';
import { ProjectDataSnapshotService } from './deals/project-data-snapshot.service';
import { BotProactiveNotifierService } from './deals/bot-proactive-notifier.service';
import { BotProgressBriefingService } from './deals/bot-progress-briefing.service';
import { ChangeOrdersService } from './deals/change-orders.service';
import { ClientTrustService } from './deals/client-trust.service';
import { DealsController } from './deals/deals.controller';
import { ChatExtensionsController } from './deals/chat-extensions.controller';
import { FilesService } from './files/files.service';
import { ShieldPreviewService } from './files/shield-preview.service';
import { FilesController } from './files/files.controller';
import { PaymentsService } from './payments/payments.service';
import { PaymentReconciliationService } from './payments/payment-reconciliation.service';
import { SePayPgService } from './payments/sepay-pg.service';
import { SubscriptionOrdersCleanupService } from './payments/subscription-orders-cleanup.service';
import { PaymentsController } from './payments/payments.controller';
import { SmartNotificationService } from './notifications/smart-notification.service';
import { NotificationsController } from './notifications/notifications.controller';
import { DealReviewsService } from './reviews/deal-reviews.service';
import { ReviewArbitrationService } from './reviews/review-arbitration.service';
import { ReviewsController } from './reviews/reviews.controller';
import { RealtimeGateway } from './realtime/realtime.gateway';

@Controller('api')
export class HealthController {
  @Get('health')
  health() {
    const ai = getPublicAiConfigSummary();
    return {
      status: 'ok',
      service:
        'PactVault Backend v7.0 (MySQL Live • SePay PG • Admin RBAC & Pay-on-Conversion Affiliate • HttpOnly Session Guard • ShieldStream v2)',
      databaseEngine: ACTIVE_DB_ENGINE,
      aiSdk: {
        sdk: ai.sdk,
        provider: ai.provider,
        endpoint: ai.endpoint,
        model: ai.model,
        isCloudKeyConfigured: ai.isCloudKeyConfigured,
        isolationPolicy: ai.isolationPolicy,
      },
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: async () => resolveDatabaseOptions(),
    }),
    TypeOrmModule.forFeature(ALL_ENTITIES),
    JwtModule.register({
      global: true,
      secret:
        process.env.JWT_SECRET || 'keochuan_jwt_prod_secret_2026_mysql_real',
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [
    HealthController,
    AuthController,
    FaceIdController,
    ReferralsController,
    AdminController,
    AiController,
    DealsController,
    ChatExtensionsController,
    FilesController,
    PaymentsController,
    NotificationsController,
    ReviewsController,
  ],
  providers: [
    JwtAuthGuard,
    AdminGuard,
    AdminBootstrapService,
    HumanGuardService,
    EmailDeliveryService,
    PasswordResetService,
    ReferralsService,
    AdminService,
    AdminFinanceService,
    RealtimeGateway,
    SmartNotificationService,
    AuthService,
    FaceIdService,
    UserQrService,
    AiService,
    ProjectDataSnapshotService,
    BotProactiveNotifierService,
    BotTaskTriageService,
    BotProgressBriefingService,
    RoomChatService,
    ChangeOrdersService,
    ClientTrustService,
    OwnerRoomsService,
    GuestPortalService,
    FilesService,
    ShieldPreviewService,
    PaymentsService,
    PaymentReconciliationService,
    SePayPgService,
    SubscriptionOrdersCleanupService,
    DealReviewsService,
    ReviewArbitrationService,
  ],
})
export class AppModule {}
