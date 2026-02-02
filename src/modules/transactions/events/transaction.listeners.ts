import { Injectable, Inject } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service';
import {
  TransactionApprovedEvent,
  TransactionRejectedEvent,
  UsageResetEvent,
} from './transaction.events';

@Injectable()
export class TransactionEventListeners {
  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly logger: CustomLoggerService,
  ) {
    this.logger.setContext('TransactionEventListeners');
  }

  @OnEvent('transaction.approved')
  async handleTransactionApproved(event: TransactionApprovedEvent) {
    this.logger.log({
      action: 'EVENT_TRANSACTION_APPROVED',
      transactionId: event.transactionId,
      cardNumber: event.cardNumber,
      amount: event.amount,
      newBalance: event.newBalance,
    });

    // Invalidate cache for card and organization
    await this.invalidateCache(event.cardNumber, event.organizationId);
  }

  @OnEvent('transaction.rejected')
  async handleTransactionRejected(event: TransactionRejectedEvent) {
    this.logger.warn({
      action: 'EVENT_TRANSACTION_REJECTED',
      transactionId: event.transactionId,
      cardNumber: event.cardNumber,
      amount: event.amount,
      reason: event.reason,
    });
  }

  @OnEvent('usage.reset')
  async handleUsageReset(event: UsageResetEvent) {
    this.logger.log({
      action: 'EVENT_USAGE_RESET',
      cardId: event.cardId,
      cardNumber: event.cardNumber,
      resetType: event.resetType,
      previousDailyUsage: event.previousDailyUsage,
      previousMonthlyUsage: event.previousMonthlyUsage,
    });

    // Invalidate card cache
    await this.cacheManager.del(`card:${event.cardNumber}`);
  }

  private async invalidateCache(cardNumber: string, organizationId: string) {
    try {
      await Promise.all([
        this.cacheManager.del(`card:${cardNumber}`),
        this.cacheManager.del(`org:${organizationId}`),
      ]);
      this.logger.debug({
        action: 'CACHE_INVALIDATED',
        cardNumber,
        organizationId,
      });
    } catch (error) {
      this.logger.error({
        action: 'CACHE_INVALIDATION_ERROR',
        cardNumber,
        organizationId,
        error: error.message,
      });
    }
  }
}
