import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { SubscriptionOrder } from '../entities/subscription-order.entity';
import { SePayPgService } from './sepay-pg.service';

export const UPGRADE_ORDER_TTL_MS =
  Math.max(1, Number(process.env.UPGRADE_ORDER_TTL_MINUTES || 15)) * 60 * 1000;

// Xóa vật lý các đơn CANCELLED sau 5 phút kể từ lúc hủy để bảng subscription_orders không bao giờ phình to
const PURGE_CANCELLED_RETENTION_MS = 5 * 60 * 1000;

@Injectable()
export class SubscriptionOrdersCleanupService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(SubscriptionOrdersCleanupService.name);
  private sweepTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(SubscriptionOrder)
    private readonly orderRepo: Repository<SubscriptionOrder>,
    private readonly sePayPgService: SePayPgService,
  ) {}

  onModuleInit() {
    const intervalMs = Math.max(
      15_000,
      Number(process.env.UPGRADE_ORDER_SWEEP_MS || 60_000),
    );
    // Quét dọn ngay khi khởi động và lặp lại mỗi 60 giây
    this.sweepExpiredAndStaleUnpaidOrders().catch((err) =>
      this.logger.warn(`Initial upgrade order cleanup warning: ${err?.message || err}`),
    );
    this.sweepTimer = setInterval(() => {
      this.sweepExpiredAndStaleUnpaidOrders().catch((err) =>
        this.logger.warn(`Upgrade order cleanup sweep error: ${err?.message || err}`),
      );
    }, intervalMs);
    if (this.sweepTimer.unref) this.sweepTimer.unref();
  }

  onModuleDestroy() {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
  }

  /**
   * 1. Mọi đơn PENDING quá 15 phút chưa thanh toán -> Hủy trên SePay PG & chuyển sang CANCELLED.
   * 2. Xóa vật lý (DELETE) các đơn CANCELLED quá hạn lưu tạm để chống tràn Database tuyệt đối.
   */
  async sweepExpiredAndStaleUnpaidOrders(): Promise<{
    cancelledCount: number;
    purgedCount: number;
  }> {
    const now = Date.now();
    const fallbackPendingCutoff = new Date(now - UPGRADE_ORDER_TTL_MS);

    const pendingOrders = await this.orderRepo.find({
      where: { status: 'PENDING' },
      order: { createdAt: 'ASC' },
      take: 100,
    });

    const expiredCandidates = pendingOrders.filter((ord) => {
      const expMs = ord.expiresAt
        ? new Date(ord.expiresAt).getTime()
        : new Date(ord.createdAt).getTime() + UPGRADE_ORDER_TTL_MS;
      return expMs <= now || new Date(ord.createdAt) <= fallbackPendingCutoff;
    });

    let cancelledCount = 0;
    for (const candidate of expiredCandidates) {
      const didCancel = await this.cancelSinglePendingOrderSafely(candidate.id);
      if (didCancel) {
        cancelledCount += 1;
        this.sePayPgService
          .cancelOrderOnGatewayBestEffort(candidate.upgradeCode)
          .catch(() => null);
      }
    }

    // Dọn sạch vật lý khỏi MySQL các đơn CANCELLED đã quá thời gian hiển thị thông báo (chỉ giữ lâu dài đơn PAID)
    const purgeBefore = new Date(now - UPGRADE_ORDER_TTL_MS - PURGE_CANCELLED_RETENTION_MS);
    const delRes = await this.orderRepo
      .createQueryBuilder()
      .delete()
      .from(SubscriptionOrder)
      .where('status = :st AND created_at <= :cutoff', {
        st: 'CANCELLED',
        cutoff: purgeBefore,
      })
      .execute();

    const purgedCount = Number(delRes.affected || 0);
    if (cancelledCount > 0 || purgedCount > 0) {
      this.logger.log(
        `[Cleanup 15m] Đã tự động hủy ${cancelledCount} đơn quá 15 phút & dọn sạch ${purgedCount} đơn rác khỏi MySQL.`,
      );
    }

    return { cancelledCount, purgedCount };
  }

  async cancelSinglePendingOrderSafely(orderId: string): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SubscriptionOrder);
      const locked = await repo.findOne({
        where: { id: orderId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!locked || locked.status !== 'PENDING') {
        return false;
      }
      locked.status = 'CANCELLED';
      await repo.save(locked);
      return true;
    });
  }
}
