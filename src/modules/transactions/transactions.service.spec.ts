import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConfigService } from '@nestjs/config';
import { TransactionsService } from './transactions.service';
import { Transaction } from './entities/transaction.entity';
import { CustomLoggerService } from '../../common/logger/custom-logger.service';
import { ProcessTransactionDto } from './dto/process-transaction.dto';

describe('TransactionsService', () => {
  let service: TransactionsService;
  let mockDataSource: Partial<DataSource>;
  let mockEntityManager: Partial<EntityManager>;
  let mockCacheManager: any;
  let mockEventEmitter: Partial<EventEmitter2>;

  // Mock data
  const mockOrganization = {
    id: 'org-1',
    name: 'Acme Corp',
    balance: 10000,
  };

  const mockCard = {
    id: 'card-1',
    cardNumber: 'CARD-001',
    organizationId: 'org-1',
    organization: mockOrganization,
    dailyLimit: 500,
    monthlyLimit: 5000,
    dailyUsage: 0,
    monthlyUsage: 0,
    lastDailyReset: new Date(),
    lastMonthlyReset: new Date(),
    isActive: true,
  };

  beforeEach(async () => {
    // Reset mocks
    mockEntityManager = {
      findOne: jest.fn(),
      save: jest.fn().mockImplementation((entity) => Promise.resolve(entity)),
      create: jest.fn().mockImplementation((_, data) => ({
        id: 'txn-123',
        ...data,
      })),
    };

    mockDataSource = {
      transaction: jest
        .fn()
        .mockImplementation((cb) => cb(mockEntityManager as EntityManager)),
    };

    mockCacheManager = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    mockEventEmitter = {
      emit: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransactionsService,
        {
          provide: getRepositoryToken(Transaction),
          useValue: {
            find: jest.fn(),
            findOne: jest.fn(),
          },
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
        {
          provide: EventEmitter2,
          useValue: mockEventEmitter,
        },
        {
          provide: CACHE_MANAGER,
          useValue: mockCacheManager,
        },
        {
          provide: CustomLoggerService,
          useValue: {
            setContext: jest.fn(),
            log: jest.fn(),
            debug: jest.fn(),
            warn: jest.fn(),
            error: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue('debug'),
          },
        },
      ],
    }).compile();

    service = module.get<TransactionsService>(TransactionsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('processTransaction', () => {
    const baseDto: ProcessTransactionDto = {
      cardNumber: 'CARD-001',
      amount: 100,
      transactionDate: new Date().toISOString(),
      stationId: 'STN-001',
      stationName: 'Test Station',
    };

    it('should approve transaction when all validations pass', async () => {
      (mockEntityManager.findOne as jest.Mock)
        .mockResolvedValueOnce({ ...mockCard }) // Card
        .mockResolvedValueOnce({ ...mockOrganization }); // Organization

      const result = await service.processTransaction(baseDto);

      expect(result.success).toBe(true);
      expect(result.status).toBe('approved');
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'transaction.approved',
        expect.any(Object),
      );
    });

    it('should reject transaction when card not found', async () => {
      (mockEntityManager.findOne as jest.Mock).mockResolvedValueOnce(null);

      const result = await service.processTransaction(baseDto);

      expect(result.success).toBe(false);
      expect(result.status).toBe('rejected');
      expect((result as any).reason).toBe('card_not_found');
    });

    it('should reject transaction when card is inactive', async () => {
      (mockEntityManager.findOne as jest.Mock).mockResolvedValueOnce({
        ...mockCard,
        isActive: false,
      });

      const result = await service.processTransaction(baseDto);

      expect(result.success).toBe(false);
      expect(result.status).toBe('rejected');
      expect((result as any).reason).toBe('card_inactive');
    });

    it('should reject transaction when organization balance is insufficient', async () => {
      (mockEntityManager.findOne as jest.Mock)
        .mockResolvedValueOnce({ ...mockCard })
        .mockResolvedValueOnce({ ...mockOrganization, balance: 50 });

      const result = await service.processTransaction({
        ...baseDto,
        amount: 100,
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('rejected');
      expect((result as any).reason).toBe('insufficient_balance');
    });

    it('should reject transaction when daily limit exceeded', async () => {
      (mockEntityManager.findOne as jest.Mock)
        .mockResolvedValueOnce({ ...mockCard, dailyUsage: 450 })
        .mockResolvedValueOnce({ ...mockOrganization });

      const result = await service.processTransaction({
        ...baseDto,
        amount: 100,
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('rejected');
      expect((result as any).reason).toBe('daily_limit_exceeded');
    });

    it('should reject transaction when monthly limit exceeded', async () => {
      (mockEntityManager.findOne as jest.Mock)
        .mockResolvedValueOnce({ ...mockCard, monthlyUsage: 4950 })
        .mockResolvedValueOnce({ ...mockOrganization });

      const result = await service.processTransaction({
        ...baseDto,
        amount: 100,
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('rejected');
      expect((result as any).reason).toBe('monthly_limit_exceeded');
    });

    it('should reset daily usage when new day', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      (mockEntityManager.findOne as jest.Mock)
        .mockResolvedValueOnce({
          ...mockCard,
          dailyUsage: 400,
          lastDailyReset: yesterday,
        })
        .mockResolvedValueOnce({ ...mockOrganization });

      const result = await service.processTransaction(baseDto);

      expect(result.success).toBe(true);
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'usage.reset',
        expect.any(Object),
      );
    });

    it('should emit transaction.rejected event on rejection', async () => {
      (mockEntityManager.findOne as jest.Mock).mockResolvedValueOnce({
        ...mockCard,
        isActive: false,
      });

      await service.processTransaction(baseDto);

      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'transaction.rejected',
        expect.any(Object),
      );
    });

    it('should reset monthly usage when new month', async () => {
      const lastMonth = new Date();
      lastMonth.setMonth(lastMonth.getMonth() - 1);

      (mockEntityManager.findOne as jest.Mock)
        .mockResolvedValueOnce({
          ...mockCard,
          monthlyUsage: 4000,
          lastMonthlyReset: lastMonth,
          lastDailyReset: new Date(), // Today, so no daily reset
        })
        .mockResolvedValueOnce({ ...mockOrganization });

      const result = await service.processTransaction(baseDto);

      expect(result.success).toBe(true);
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'usage.reset',
        expect.any(Object),
      );
    });

    it('should handle transaction error gracefully', async () => {
      const testError = new Error('Database connection failed');
      (mockDataSource.transaction as jest.Mock).mockRejectedValueOnce(
        testError,
      );

      await expect(service.processTransaction(baseDto)).rejects.toThrow(
        'Database connection failed',
      );
    });

    it('should reject when organization not found', async () => {
      (mockEntityManager.findOne as jest.Mock)
        .mockResolvedValueOnce({ ...mockCard })
        .mockResolvedValueOnce(null); // Organization not found

      const result = await service.processTransaction(baseDto);

      expect(result.success).toBe(false);
      expect(result.status).toBe('rejected');
    });
  });

  describe('findAll', () => {
    it('should return all transactions', async () => {
      const mockTransactions = [
        { id: 'txn-1', amount: 50, status: 'approved' },
        { id: 'txn-2', amount: 100, status: 'rejected' },
      ];

      const mockRepo = {
        find: jest.fn().mockResolvedValue(mockTransactions),
        findOne: jest.fn(),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          TransactionsService,
          {
            provide: getRepositoryToken(Transaction),
            useValue: mockRepo,
          },
          {
            provide: DataSource,
            useValue: mockDataSource,
          },
          {
            provide: EventEmitter2,
            useValue: mockEventEmitter,
          },
          {
            provide: CACHE_MANAGER,
            useValue: mockCacheManager,
          },
          {
            provide: CustomLoggerService,
            useValue: {
              setContext: jest.fn(),
              log: jest.fn(),
              debug: jest.fn(),
              warn: jest.fn(),
              error: jest.fn(),
            },
          },
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn().mockReturnValue('debug'),
            },
          },
        ],
      }).compile();

      const svc = module.get<TransactionsService>(TransactionsService);
      const result = await svc.findAll();

      expect(result).toEqual(mockTransactions);
      expect(mockRepo.find).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return a transaction by id', async () => {
      const mockTransaction = { id: 'txn-1', amount: 50, status: 'approved' };

      const mockRepo = {
        find: jest.fn(),
        findOne: jest.fn().mockResolvedValue(mockTransaction),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          TransactionsService,
          {
            provide: getRepositoryToken(Transaction),
            useValue: mockRepo,
          },
          {
            provide: DataSource,
            useValue: mockDataSource,
          },
          {
            provide: EventEmitter2,
            useValue: mockEventEmitter,
          },
          {
            provide: CACHE_MANAGER,
            useValue: mockCacheManager,
          },
          {
            provide: CustomLoggerService,
            useValue: {
              setContext: jest.fn(),
              log: jest.fn(),
              debug: jest.fn(),
              warn: jest.fn(),
              error: jest.fn(),
            },
          },
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn().mockReturnValue('debug'),
            },
          },
        ],
      }).compile();

      const svc = module.get<TransactionsService>(TransactionsService);
      const result = await svc.findOne('txn-1');

      expect(result).toEqual(mockTransaction);
      expect(mockRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'txn-1' },
        relations: ['card', 'organization'],
      });
    });

    it('should return null when transaction not found', async () => {
      const mockRepo = {
        find: jest.fn(),
        findOne: jest.fn().mockResolvedValue(null),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          TransactionsService,
          {
            provide: getRepositoryToken(Transaction),
            useValue: mockRepo,
          },
          {
            provide: DataSource,
            useValue: mockDataSource,
          },
          {
            provide: EventEmitter2,
            useValue: mockEventEmitter,
          },
          {
            provide: CACHE_MANAGER,
            useValue: mockCacheManager,
          },
          {
            provide: CustomLoggerService,
            useValue: {
              setContext: jest.fn(),
              log: jest.fn(),
              debug: jest.fn(),
              warn: jest.fn(),
              error: jest.fn(),
            },
          },
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn().mockReturnValue('debug'),
            },
          },
        ],
      }).compile();

      const svc = module.get<TransactionsService>(TransactionsService);
      const result = await svc.findOne('nonexistent');

      expect(result).toBeNull();
    });
  });
});
