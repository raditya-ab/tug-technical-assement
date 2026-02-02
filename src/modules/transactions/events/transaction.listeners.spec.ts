import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConfigService } from '@nestjs/config';
import { TransactionEventListeners } from './transaction.listeners';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service';
import {
  TransactionApprovedEvent,
  TransactionRejectedEvent,
  UsageResetEvent,
} from './transaction.events';

describe('TransactionEventListeners', () => {
  let listeners: TransactionEventListeners;
  let cacheManager: any;
  let mockLogger: Partial<CustomLoggerService>;

  beforeEach(async () => {
    cacheManager = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    mockLogger = {
      setContext: jest.fn(),
      log: jest.fn(),
      debug: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransactionEventListeners,
        {
          provide: CACHE_MANAGER,
          useValue: cacheManager,
        },
        {
          provide: CustomLoggerService,
          useValue: mockLogger,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue('debug'),
          },
        },
      ],
    }).compile();

    listeners = module.get<TransactionEventListeners>(
      TransactionEventListeners,
    );
  });

  it('should be defined', () => {
    expect(listeners).toBeDefined();
  });

  describe('handleTransactionApproved', () => {
    it('should log approved event and invalidate cache', async () => {
      const event = new TransactionApprovedEvent(
        'txn-1',
        'card-1',
        'org-1',
        50,
        9950,
        'CARD-001',
        'STN-123',
      );

      await listeners.handleTransactionApproved(event);

      expect(mockLogger.log).toHaveBeenCalled();
      expect(cacheManager.del).toHaveBeenCalledWith('card:CARD-001');
      expect(cacheManager.del).toHaveBeenCalledWith('org:org-1');
    });
  });

  describe('handleTransactionRejected', () => {
    it('should log rejected event', async () => {
      const event = new TransactionRejectedEvent(
        'txn-1',
        'card-1',
        'org-1',
        50,
        'daily_limit_exceeded',
        'CARD-001',
        'STN-123',
      );

      await listeners.handleTransactionRejected(event);

      expect(mockLogger.warn).toHaveBeenCalled();
    });
  });

  describe('handleUsageReset', () => {
    it('should log usage reset and invalidate card cache', async () => {
      const event = new UsageResetEvent(
        'card-1',
        'CARD-001',
        'daily',
        400,
        undefined,
      );

      await listeners.handleUsageReset(event);

      expect(mockLogger.log).toHaveBeenCalled();
      expect(cacheManager.del).toHaveBeenCalledWith('card:CARD-001');
    });

    it('should handle both daily and monthly reset', async () => {
      const event = new UsageResetEvent(
        'card-1',
        'CARD-001',
        'both',
        400,
        2000,
      );

      await listeners.handleUsageReset(event);

      expect(mockLogger.log).toHaveBeenCalled();
    });
  });

  describe('cache invalidation error handling', () => {
    it('should log error when cache invalidation fails', async () => {
      cacheManager.del.mockRejectedValueOnce(new Error('Cache error'));

      const event = new TransactionApprovedEvent(
        'txn-1',
        'card-1',
        'org-1',
        50,
        9950,
        'CARD-001',
      );

      await listeners.handleTransactionApproved(event);

      expect(mockLogger.error).toHaveBeenCalled();
    });
  });
});

describe('TransactionEvents', () => {
  describe('TransactionApprovedEvent', () => {
    it('should create event with all properties', () => {
      const event = new TransactionApprovedEvent(
        'txn-1',
        'card-1',
        'org-1',
        50,
        9950,
        'CARD-001',
        'STN-123',
      );

      expect(event.transactionId).toBe('txn-1');
      expect(event.cardId).toBe('card-1');
      expect(event.organizationId).toBe('org-1');
      expect(event.amount).toBe(50);
      expect(event.newBalance).toBe(9950);
      expect(event.cardNumber).toBe('CARD-001');
      expect(event.stationId).toBe('STN-123');
    });
  });

  describe('TransactionRejectedEvent', () => {
    it('should create event with all properties', () => {
      const event = new TransactionRejectedEvent(
        'txn-1',
        'card-1',
        'org-1',
        50,
        'insufficient_balance',
        'CARD-001',
        'STN-123',
      );

      expect(event.transactionId).toBe('txn-1');
      expect(event.reason).toBe('insufficient_balance');
    });
  });

  describe('UsageResetEvent', () => {
    it('should create event with all properties', () => {
      const event = new UsageResetEvent(
        'card-1',
        'CARD-001',
        'both',
        400,
        2000,
      );

      expect(event.cardId).toBe('card-1');
      expect(event.cardNumber).toBe('CARD-001');
      expect(event.resetType).toBe('both');
      expect(event.previousDailyUsage).toBe(400);
      expect(event.previousMonthlyUsage).toBe(2000);
    });
  });
});
