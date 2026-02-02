import { Injectable, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { CustomLoggerService } from '../../common/logger/custom-logger.service';
import { Transaction, RejectionReason } from './entities/transaction.entity';
import { Card } from '../cards/entities/card.entity';
import { Organization } from '../organizations/entities/organization.entity';
import { ProcessTransactionDto } from './dto/process-transaction.dto';
import {
  TransactionResponseDto,
  TransactionSuccessResponseDto,
  TransactionRejectedResponseDto,
} from './dto/transaction-response.dto';
import {
  TransactionApprovedEvent,
  TransactionRejectedEvent,
  UsageResetEvent,
} from './events/transaction.events';

const REJECTION_MESSAGES: Record<RejectionReason, string> = {
  card_not_found: 'Card number does not exist',
  card_inactive: 'Card has been deactivated',
  insufficient_balance: 'Organization balance is insufficient',
  daily_limit_exceeded: "Transaction would exceed card's daily spending limit",
  monthly_limit_exceeded:
    "Transaction would exceed card's monthly spending limit",
};

@Injectable()
export class TransactionsService {
  constructor(
    @InjectRepository(Transaction)
    private readonly transactionRepository: Repository<Transaction>,
    private readonly dataSource: DataSource,
    private readonly eventEmitter: EventEmitter2,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly logger: CustomLoggerService,
  ) {
    this.logger.setContext('TransactionsService');
  }

  async processTransaction(
    dto: ProcessTransactionDto,
    requestId?: string,
  ): Promise<TransactionResponseDto> {
    this.logger.log({
      action: 'PROCESS_TRANSACTION_START',
      requestId,
      cardNumber: dto.cardNumber,
      amount: dto.amount,
      stationId: dto.stationId,
    });

    const startTime = Date.now();

    try {
      const result = await this.dataSource.transaction(async (manager) => {
        // 1. Lock card FIRST - prevents other transactions from reading/writing
        this.logger.debug({
          action: 'ACQUIRING_CARD_LOCK',
          requestId,
          cardNumber: dto.cardNumber,
        });

        const card = await manager.findOne(Card, {
          where: { cardNumber: dto.cardNumber },
          lock: { mode: 'pessimistic_write' },
        });

        if (!card) {
          this.logger.warn({
            action: 'CARD_NOT_FOUND',
            requestId,
            cardNumber: dto.cardNumber,
          });
          return this.createRejectionWithoutCard(
            manager,
            dto,
            'card_not_found',
            requestId,
          );
        }

        if (!card.isActive) {
          this.logger.warn({
            action: 'CARD_INACTIVE',
            requestId,
            cardNumber: dto.cardNumber,
            cardId: card.id,
          });
          return this.createRejectedTransaction(
            manager,
            card,
            dto,
            'card_inactive',
            requestId,
          );
        }

        // 2. Lock organization SECOND (consistent order prevents deadlock)
        this.logger.debug({
          action: 'ACQUIRING_ORG_LOCK',
          requestId,
          organizationId: card.organizationId,
        });

        const org = await manager.findOne(Organization, {
          where: { id: card.organizationId },
          lock: { mode: 'pessimistic_write' },
        });

        if (!org) {
          this.logger.error({
            action: 'ORGANIZATION_NOT_FOUND',
            requestId,
            cardNumber: dto.cardNumber,
            organizationId: card.organizationId,
          });
          return this.createRejectedTransaction(
            manager,
            card,
            dto,
            'card_inactive', // Treat missing org as inactive
            requestId,
          );
        }

        // 3. Reset usage if needed
        const resetResult = this.resetUsageIfNeeded(
          card,
          new Date(dto.transactionDate),
        );
        if (resetResult.dailyReset || resetResult.monthlyReset) {
          this.logger.log({
            action: 'USAGE_RESET',
            requestId,
            cardNumber: dto.cardNumber,
            dailyReset: resetResult.dailyReset,
            monthlyReset: resetResult.monthlyReset,
          });

          // Emit reset event
          this.eventEmitter.emit(
            'usage.reset',
            new UsageResetEvent(
              card.id,
              card.cardNumber,
              resetResult.dailyReset && resetResult.monthlyReset
                ? 'both'
                : resetResult.dailyReset
                  ? 'daily'
                  : 'monthly',
              resetResult.previousDailyUsage,
              resetResult.previousMonthlyUsage,
            ),
          );
        }

        // 4. Validate balance
        if (Number(org.balance) < dto.amount) {
          this.logger.warn({
            action: 'INSUFFICIENT_BALANCE',
            requestId,
            cardNumber: dto.cardNumber,
            required: dto.amount,
            available: org.balance,
          });
          return this.createRejectedTransactionWithOrg(
            manager,
            card,
            org,
            dto,
            'insufficient_balance',
            requestId,
          );
        }

        // 5. Validate daily limit
        if (Number(card.dailyUsage) + dto.amount > Number(card.dailyLimit)) {
          this.logger.warn({
            action: 'DAILY_LIMIT_EXCEEDED',
            requestId,
            cardNumber: dto.cardNumber,
            currentUsage: card.dailyUsage,
            limit: card.dailyLimit,
            requested: dto.amount,
          });
          return this.createRejectedTransactionWithOrg(
            manager,
            card,
            org,
            dto,
            'daily_limit_exceeded',
            requestId,
          );
        }

        // 6. Validate monthly limit
        if (
          Number(card.monthlyUsage) + dto.amount >
          Number(card.monthlyLimit)
        ) {
          this.logger.warn({
            action: 'MONTHLY_LIMIT_EXCEEDED',
            requestId,
            cardNumber: dto.cardNumber,
            currentUsage: card.monthlyUsage,
            limit: card.monthlyLimit,
            requested: dto.amount,
          });
          return this.createRejectedTransactionWithOrg(
            manager,
            card,
            org,
            dto,
            'monthly_limit_exceeded',
            requestId,
          );
        }

        // 7. Process approved transaction
        const previousBalance = Number(org.balance);
        org.balance = Number(org.balance) - dto.amount;
        card.dailyUsage = Number(card.dailyUsage) + dto.amount;
        card.monthlyUsage = Number(card.monthlyUsage) + dto.amount;

        await manager.save(org);
        await manager.save(card);

        const transaction = manager.create(Transaction, {
          cardId: card.id,
          organizationId: org.id,
          amount: dto.amount,
          stationId: dto.stationId,
          stationName: dto.stationName,
          status: 'approved',
          transactionDate: new Date(dto.transactionDate),
        });
        await manager.save(transaction);

        this.logger.log({
          action: 'TRANSACTION_APPROVED',
          requestId,
          transactionId: transaction.id,
          cardNumber: dto.cardNumber,
          amount: dto.amount,
          previousBalance,
          newBalance: org.balance,
          dailyUsage: card.dailyUsage,
          monthlyUsage: card.monthlyUsage,
        });

        // Emit approved event
        this.eventEmitter.emit(
          'transaction.approved',
          new TransactionApprovedEvent(
            transaction.id,
            card.id,
            org.id,
            dto.amount,
            Number(org.balance),
            dto.cardNumber,
            dto.stationId,
          ),
        );

        const response: TransactionSuccessResponseDto = {
          success: true,
          transactionId: transaction.id,
          status: 'approved',
          remainingBalance: Number(org.balance),
          cardDailyRemaining: Number(card.dailyLimit) - Number(card.dailyUsage),
          cardMonthlyRemaining:
            Number(card.monthlyLimit) - Number(card.monthlyUsage),
        };

        return response;
      });

      const duration = Date.now() - startTime;
      this.logger.debug({
        action: 'PROCESS_TRANSACTION_COMPLETE',
        requestId,
        duration: `${duration}ms`,
        success: result.success,
      });

      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error(
        {
          action: 'PROCESS_TRANSACTION_ERROR',
          requestId,
          cardNumber: dto.cardNumber,
          duration: `${duration}ms`,
          error: error.message,
        },
        error.stack,
      );
      throw error;
    }
  }

  private resetUsageIfNeeded(
    card: Card,
    transactionDate: Date,
  ): {
    dailyReset: boolean;
    monthlyReset: boolean;
    previousDailyUsage?: number;
    previousMonthlyUsage?: number;
  } {
    const today = new Date(transactionDate);
    today.setUTCHours(0, 0, 0, 0);

    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    let dailyReset = false;
    let monthlyReset = false;
    let previousDailyUsage: number | undefined;
    let previousMonthlyUsage: number | undefined;

    // Check daily reset
    if (!card.lastDailyReset || new Date(card.lastDailyReset) < today) {
      previousDailyUsage = Number(card.dailyUsage);
      card.dailyUsage = 0;
      card.lastDailyReset = today;
      dailyReset = true;
    }

    // Check monthly reset
    if (!card.lastMonthlyReset || new Date(card.lastMonthlyReset) < thisMonth) {
      previousMonthlyUsage = Number(card.monthlyUsage);
      card.monthlyUsage = 0;
      card.lastMonthlyReset = thisMonth;
      monthlyReset = true;
    }

    return {
      dailyReset,
      monthlyReset,
      previousDailyUsage,
      previousMonthlyUsage,
    };
  }

  private async createRejectionWithoutCard(
    _manager: any,
    dto: ProcessTransactionDto,
    reason: RejectionReason,
    _requestId?: string,
  ): Promise<TransactionRejectedResponseDto> {
    // Create a transaction record even for card_not_found
    // We don't have a card or org, so we can't save to DB
    // Just return the rejection response
    const response: TransactionRejectedResponseDto = {
      success: false,
      transactionId: '', // No transaction ID for card_not_found
      status: 'rejected',
      reason,
      message: REJECTION_MESSAGES[reason],
    };

    return response;
  }

  private async createRejectedTransaction(
    manager: any,
    card: Card,
    dto: ProcessTransactionDto,
    reason: RejectionReason,
    _requestId?: string,
  ): Promise<TransactionRejectedResponseDto> {
    const transaction = manager.create(Transaction, {
      cardId: card.id,
      organizationId: card.organizationId,
      amount: dto.amount,
      stationId: dto.stationId,
      stationName: dto.stationName,
      status: 'rejected',
      rejectionReason: reason,
      transactionDate: new Date(dto.transactionDate),
    });
    await manager.save(transaction);

    // Emit rejected event
    this.eventEmitter.emit(
      'transaction.rejected',
      new TransactionRejectedEvent(
        transaction.id,
        card.id,
        card.organizationId,
        dto.amount,
        reason,
        dto.cardNumber,
        dto.stationId,
      ),
    );

    const response: TransactionRejectedResponseDto = {
      success: false,
      transactionId: transaction.id,
      status: 'rejected',
      reason,
      message: REJECTION_MESSAGES[reason],
    };

    return response;
  }

  private async createRejectedTransactionWithOrg(
    manager: any,
    card: Card,
    org: Organization,
    dto: ProcessTransactionDto,
    reason: RejectionReason,
    _requestId?: string,
  ): Promise<TransactionRejectedResponseDto> {
    const transaction = manager.create(Transaction, {
      cardId: card.id,
      organizationId: org.id,
      amount: dto.amount,
      stationId: dto.stationId,
      stationName: dto.stationName,
      status: 'rejected',
      rejectionReason: reason,
      transactionDate: new Date(dto.transactionDate),
    });
    await manager.save(transaction);

    // Emit rejected event
    this.eventEmitter.emit(
      'transaction.rejected',
      new TransactionRejectedEvent(
        transaction.id,
        card.id,
        org.id,
        dto.amount,
        reason,
        dto.cardNumber,
        dto.stationId,
      ),
    );

    const response: TransactionRejectedResponseDto = {
      success: false,
      transactionId: transaction.id,
      status: 'rejected',
      reason,
      message: REJECTION_MESSAGES[reason],
    };

    return response;
  }

  async findAll(): Promise<Transaction[]> {
    return this.transactionRepository.find({
      relations: ['card', 'organization'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Transaction | null> {
    return this.transactionRepository.findOne({
      where: { id },
      relations: ['card', 'organization'],
    });
  }
}
