import {
  Injectable,
  Logger,
  BadRequestException,
  OnModuleDestroy,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { NotificationSubscription } from '../entities/notification-subscription.entity';
import { Deal } from '../entities/deal.entity';
import { DeliverableFile } from '../entities/deliverable-file.entity';
import { RoomMessage } from '../entities/room-message.entity';
import { ScopeRequest } from '../entities/scope-request.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import {
  dispatchVapidWebPush,
  getOrGenerateVapidKeys,
} from './vapid-webpush.util';
import { formatFriendlyNotificationCopy } from './friendly-notification-copy.util';
import { synthesizeDealNotificationsFromMysql } from './notification-feed-hydrator.util';

export interface BotNotificationEventInput {
  dealId: string;
  roomCode: string;
  ownerUserId: string;
  targetRole: 'OWNER' | 'CLIENT';
  category:
    | 'CHAT_MESSAGE'
    | 'FILE_UPLOADED'
    | 'TASK_CAPTURED'
    | 'QUOTE_SENT'
    | 'CONTRACT_APPROVED'
    | 'PREVIEW_ACCEPTED'
    | 'REVISION_REQUESTED'
    | 'PAYMENT_NOTIFIED'
    | 'PAYMENT_UNLOCKED'
    | 'SLA_ALERT'
    | 'REVIEW_POSTED'
    | 'APPEAL_RESOLVED';
  priority: 'NORMAL' | 'CRITICAL';
  senderName: string;
  title: string;
  body: string;
  deepLinkPath: string;
}

export interface InAppBotFeedItem {
  id: string;
  dealId: string;
  roomCode: string;
  targetRole: 'OWNER' | 'CLIENT';
  category: string;
  priority: 'NORMAL' | 'CRITICAL';
  title: string;
  body: string;
  deepLinkPath: string;
  coalescedCount: number;
  isRead: boolean;
  createdAt: string;
}

interface PendingChatBurst {
  input: BotNotificationEventInput;
  snippets: string[];
  timer: NodeJS.Timeout;
}

@Injectable()
export class SmartNotificationService implements OnModuleDestroy {
  private readonly logger = new Logger(SmartNotificationService.name);
  private readonly pendingBursts = new Map<string, PendingChatBurst>();
  private readonly lastImmediateChatAt = new Map<string, number>();
  private readonly inAppFeed = new Map<string, InAppBotFeedItem[]>();
  private readonly markedReadIds = new Map<string, Set<string>>();
  private readonly dealMetaCache = new Map<
    string,
    { title: string; publicSlug: string; cachedAt: number }
  >();
  private readonly chatCoalesceWindowMs = Number(
    process.env.BOT_NOTIFY_COALESCE_MS || 8000,
  );

  constructor(
    @InjectRepository(NotificationSubscription)
    private readonly subRepo: Repository<NotificationSubscription>,
    @InjectRepository(Deal)
    private readonly dealRepo: Repository<Deal>,
    @InjectRepository(DeliverableFile)
    private readonly fileRepo: Repository<DeliverableFile>,
    @InjectRepository(ScopeRequest)
    private readonly scopeRepo: Repository<ScopeRequest>,
    @InjectRepository(RoomMessage)
    private readonly msgRepo: Repository<RoomMessage>,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  onModuleDestroy() {
    for (const burst of this.pendingBursts.values()) clearTimeout(burst.timer);
    this.pendingBursts.clear();
  }

  getVapidPublicKey() {
    return {
      vapidPublicKey: getOrGenerateVapidKeys().publicKeyBase64Url,
    };
  }

  private feedKey(role: 'OWNER' | 'CLIENT', id: string): string {
    return role === 'OWNER' ? `owner:${id}` : `client:${id}`;
  }

  private async resolveDealMeta(dealId: string): Promise<{
    title: string;
    publicSlug: string;
  }> {
    const cached = this.dealMetaCache.get(dealId);
    if (cached && Date.now() - cached.cachedAt < 5 * 60 * 1000) {
      return cached;
    }
    const deal = await this.dealRepo.findOne({ where: { id: dealId } });
    const entry = {
      title: deal?.title || '',
      publicSlug: deal?.publicSlug || '',
      cachedAt: Date.now(),
    };
    if (this.dealMetaCache.size > 300) {
      const oldestKey = this.dealMetaCache.keys().next().value;
      if (oldestKey) this.dealMetaCache.delete(oldestKey);
    }
    this.dealMetaCache.set(dealId, entry);
    return entry;
  }

  async registerSubscription(params: {
    targetRole: 'OWNER' | 'CLIENT';
    userId?: string | null;
    dealId?: string | null;
    participantKey?: string | null;
    channelType: 'WEB_PUSH' | 'IN_APP';
    pushSubscription?: {
      endpoint: string;
      keys?: { p256dh?: string; auth?: string };
    };
  }) {
    if (params.channelType === 'WEB_PUSH') {
      const ep = params.pushSubscription?.endpoint?.trim();
      const p256dh = params.pushSubscription?.keys?.p256dh?.trim();
      const auth = params.pushSubscription?.keys?.auth?.trim();
      if (!ep || !p256dh || !auth) {
        throw new BadRequestException(
          'Thiếu khóa mã hóa Web Push (endpoint, p256dh, auth)',
        );
      }

      const existing = await this.subRepo.findOne({
        where: {
          targetRole: params.targetRole,
          channelType: 'WEB_PUSH',
          pushEndpoint: ep,
        },
      });
      if (existing) {
        existing.pushP256dh = p256dh;
        existing.pushAuth = auth;
        existing.isActive = true;
        existing.userId = params.userId || existing.userId;
        existing.dealId = params.dealId || existing.dealId;
        existing.participantKey =
          params.participantKey || existing.participantKey;
        await this.subRepo.save(existing);
        return { subscribed: true, channelType: 'WEB_PUSH', id: existing.id };
      }

      const created = await this.subRepo.save(
        this.subRepo.create({
          id: crypto.randomUUID(),
          targetRole: params.targetRole,
          channelType: 'WEB_PUSH',
          userId: params.userId || null,
          dealId: params.dealId || null,
          participantKey: params.participantKey || null,
          pushEndpoint: ep,
          pushP256dh: p256dh,
          pushAuth: auth,
          isActive: true,
        }),
      );
      return { subscribed: true, channelType: 'WEB_PUSH', id: created.id };
    }

    const existingInApp = await this.subRepo.findOne({
      where:
        params.targetRole === 'OWNER'
          ? {
              targetRole: 'OWNER',
              channelType: 'IN_APP',
              userId: params.userId || undefined,
            }
          : {
              targetRole: 'CLIENT',
              channelType: 'IN_APP',
              dealId: params.dealId || undefined,
              participantKey: params.participantKey || undefined,
            },
    });
    if (existingInApp) {
      existingInApp.isActive = true;
      await this.subRepo.save(existingInApp);
      return { subscribed: true, channelType: 'IN_APP', id: existingInApp.id };
    }

    const inApp = await this.subRepo.save(
      this.subRepo.create({
        id: crypto.randomUUID(),
        targetRole: params.targetRole,
        channelType: 'IN_APP',
        userId: params.userId || null,
        dealId: params.dealId || null,
        participantKey: params.participantKey || null,
        isActive: true,
      }),
    );
    return { subscribed: true, channelType: 'IN_APP', id: inApp.id };
  }

  async getSubscriptionStatus(params: {
    targetRole: 'OWNER' | 'CLIENT';
    userId?: string;
    dealId?: string;
    roomCode?: string;
  }) {
    const where: any =
      params.targetRole === 'OWNER'
        ? { targetRole: 'OWNER', userId: params.userId, isActive: true }
        : { targetRole: 'CLIENT', dealId: params.dealId, isActive: true };

    const subs = await this.subRepo.find({ where });
    const key =
      params.targetRole === 'OWNER' && params.userId
        ? this.feedKey('OWNER', params.userId)
        : this.feedKey('CLIENT', params.roomCode || '');

    let feed = this.inAppFeed.get(key) || [];
    if (feed.length === 0) {
      feed = await this.hydrateFeedFromMysql(params, key);
    }

    const readSet = this.markedReadIds.get(key);
    if (readSet) {
      for (const item of feed) {
        if (readSet.has(item.id)) item.isRead = true;
      }
    }

    return {
      acceptedPermission: subs.length > 0,
      activeChannels: Array.from(new Set(subs.map((s) => s.channelType))),
      subscriptionCount: subs.length,
      unreadCount: feed.filter((f) => !f.isRead).length,
      recentNotifications: feed.slice(0, 20),
    };
  }

  private async hydrateFeedFromMysql(
    params: {
      targetRole: 'OWNER' | 'CLIENT';
      userId?: string;
      dealId?: string;
      roomCode?: string;
    },
    key: string,
  ): Promise<InAppBotFeedItem[]> {
    const deals =
      params.targetRole === 'OWNER' && params.userId
        ? await this.dealRepo.find({
            where: { userId: params.userId },
            order: { updatedAt: 'DESC' },
            take: 8,
          })
        : params.dealId
          ? await this.dealRepo.find({ where: { id: params.dealId } })
          : [];

    const hydrated: InAppBotFeedItem[] = [];
    for (const deal of deals) {
      const [files, tasks, recentMessages] = await Promise.all([
        this.fileRepo.find({
          where: { dealId: deal.id },
          order: { createdAt: 'ASC' },
        }),
        this.scopeRepo.find({
          where: { dealId: deal.id },
          order: { createdAt: 'ASC' },
        }),
        this.msgRepo.find({
          where: { dealId: deal.id },
          order: { createdAt: 'DESC' },
          take: 8,
        }),
      ]);
      hydrated.push(
        ...synthesizeDealNotificationsFromMysql({
          deal,
          targetRole: params.targetRole,
          files,
          tasks,
          recentMessages: recentMessages.reverse(),
        }),
      );
    }

    const sorted = hydrated
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 20);
    if (sorted.length > 0) {
      this.inAppFeed.set(key, sorted);
    }
    return sorted;
  }

  markFeedRead(targetRole: 'OWNER' | 'CLIENT', keyId: string) {
    const key = this.feedKey(targetRole, keyId);
    const list = this.inAppFeed.get(key) || [];
    const set = this.markedReadIds.get(key) || new Set<string>();
    for (const item of list) {
      item.isRead = true;
      set.add(item.id);
    }
    this.markedReadIds.set(key, set);
    return { markedRead: list.length };
  }

  async notifyCounterpart(input: BotNotificationEventInput) {
    if (input.category === 'CHAT_MESSAGE' && input.priority === 'NORMAL') {
      const burstKey = `${input.dealId}:${input.targetRole}`;
      const existing = this.pendingBursts.get(burstKey);
      if (existing) {
        existing.snippets.push(input.body);
        return { queuedInBurst: true, burstCount: existing.snippets.length };
      }

      const now = Date.now();
      const lastSent = this.lastImmediateChatAt.get(burstKey) || 0;
      if (now - lastSent >= 8000) {
        this.lastImmediateChatAt.set(burstKey, now);
        return this.dispatchNow(input, 1);
      }

      const timer = setTimeout(() => {
        this.flushChatBurst(burstKey).catch((e) =>
          this.logger.warn(`Flush burst error: ${e?.message || e}`),
        );
      }, this.chatCoalesceWindowMs);
      if (timer.unref) timer.unref();

      this.pendingBursts.set(burstKey, {
        input,
        snippets: [input.body],
        timer,
      });
      return { queuedInBurst: true, burstCount: 1 };
    }

    return this.dispatchNow(input, 1);
  }

  private async flushChatBurst(burstKey: string) {
    const burst = this.pendingBursts.get(burstKey);
    if (!burst) return;
    clearTimeout(burst.timer);
    this.pendingBursts.delete(burstKey);

    const count = burst.snippets.length;
    const latestSnippet = burst.snippets[burst.snippets.length - 1] || '';

    await this.dispatchNow(
      {
        ...burst.input,
        body: latestSnippet,
      },
      count,
    );
  }

  private async dispatchNow(
    input: BotNotificationEventInput,
    coalescedCount: number,
  ) {
    // Nếu tin nhắn chat được gửi khi người nhận đang trực tiếp mở và focus ngay tại màn hình chat của phòng đó -> không làm phiền
    const activelyReadingThisChat =
      input.category === 'CHAT_MESSAGE' &&
      this.realtimeGateway.isRecipientActivelyFocusedInRoom(
        input.roomCode,
        input.targetRole,
        true,
      );
    if (activelyReadingThisChat) {
      return { dispatched: false, skippedBecauseActivelyReadingChat: true };
    }

    const dealMeta = await this.resolveDealMeta(input.dealId);
    const friendly = formatFriendlyNotificationCopy(
      input,
      dealMeta.title,
      coalescedCount,
    );

    const feedItem: InAppBotFeedItem = {
      id: crypto.randomUUID(),
      dealId: input.dealId,
      roomCode: input.roomCode,
      targetRole: input.targetRole,
      category: input.category,
      priority: input.priority,
      title: friendly.title,
      body: friendly.body,
      deepLinkPath: input.deepLinkPath,
      coalescedCount,
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    const key =
      input.targetRole === 'OWNER'
        ? this.feedKey('OWNER', input.ownerUserId)
        : this.feedKey('CLIENT', input.roomCode);
    this.inAppFeed.set(
      key,
      [feedItem, ...(this.inAppFeed.get(key) || [])].slice(0, 40),
    );

    // Đẩy sự kiện Realtime trực tiếp ra Web/App để hiện Popup nổi + Tiếng chuông + System Notification
    if (input.targetRole === 'OWNER') {
      this.realtimeGateway.emitUserEvent(
        input.ownerUserId,
        'SMART_BOT_NOTIFICATION',
        { notification: feedItem },
      );
    } else {
      this.realtimeGateway.emitRoomEvent(
        input.roomCode,
        dealMeta.publicSlug,
        'SMART_BOT_NOTIFICATION',
        { notification: feedItem },
      );
    }

    const where: any =
      input.targetRole === 'OWNER'
        ? {
            targetRole: 'OWNER',
            channelType: 'WEB_PUSH',
            userId: input.ownerUserId,
            isActive: true,
          }
        : {
            targetRole: 'CLIENT',
            channelType: 'WEB_PUSH',
            dealId: input.dealId,
            isActive: true,
          };
    const subs = await this.subRepo.find({ where });

    for (const sub of subs) {
      try {
        if (sub.pushEndpoint && sub.pushP256dh && sub.pushAuth) {
          const res = await dispatchVapidWebPush(
            {
              endpoint: sub.pushEndpoint,
              p256dh: sub.pushP256dh,
              auth: sub.pushAuth,
            },
            {
              title: friendly.title,
              body: friendly.body,
              url: input.deepLinkPath,
              roomCode: input.roomCode,
              category: input.category,
              priority: input.priority,
            },
          );
          if (res.expired) sub.isActive = false;
        }
        sub.lastNotifiedAt = new Date();
        await this.subRepo.save(sub);
      } catch (err: any) {
        this.logger.warn(`WebPush dispatch skipped: ${err?.message || err}`);
      }
    }

    return { dispatched: true, webPushCount: subs.length };
  }
}
