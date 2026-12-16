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
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { AiService } from './ai/ai.service';
import { AiController } from './ai/ai.controller';
import { getPublicAiConfigSummary } from './ai/ai.config';
import { OwnerRoomsService } from './deals/owner-rooms.service';
import { GuestPortalService } from './deals/guest-portal.service';
import { RoomChatService } from './deals/room-chat.service';
import { BotTaskTriageService } from './deals/bot-task-triage.service';
import { BotProgressBriefingService } from './deals/bot-progress-briefing.service';
import { ChangeOrdersService } from './deals/change-orders.service';
import { ClientTrustService } from './deals/client-trust.service';
import { DealsController } from './deals/deals.controller';
import { FilesService } from './files/files.service';
import { FilesController } from './files/files.controller';
import { PaymentsService } from './payments/payments.service';
import { PaymentsController } from './payments/payments.controller';
import { RealtimeGateway } from './realtime/realtime.gateway';

@Controller('api')
export class HealthController {
  @Get('health')
  health() {
    const ai = getPublicAiConfigSummary();
    return {
      status: 'ok',
      service:
        'PactVault Backend v5.0 (MySQL Live • Smart Vietnamese @bot • Return-Visit Progress Concierge • Contract v2+ • Hybrid QR • Trust Shield)',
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
    AiController,
    DealsController,
    FilesController,
    PaymentsController,
  ],
  providers: [
    JwtAuthGuard,
    RealtimeGateway,
    AuthService,
    UserQrService,
    AiService,
    BotTaskTriageService,
    BotProgressBriefingService,
    RoomChatService,
    ChangeOrdersService,
    ClientTrustService,
    OwnerRoomsService,
    GuestPortalService,
    FilesService,
    PaymentsService,
  ],
})
export class AppModule {}
