import { Test, TestingModule } from '@nestjs/testing';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { Transaction } from './entities/transaction.entity';

describe('TransactionsController', () => {
  let controller: TransactionsController;
  let service: TransactionsService;

  const mockTransaction: Partial<Transaction> = {
    id: 'txn-1',
    cardId: 'card-1',
    organizationId: 'org-1',
    amount: 50,
    status: 'approved',
    transactionDate: new Date(),
    createdAt: new Date(),
  };

  const mockSuccessResponse = {
    success: true,
    transactionId: 'txn-1',
    status: 'approved',
    remainingBalance: 9950,
    cardDailyRemaining: 450,
    cardMonthlyRemaining: 4950,
  };

  beforeEach(async () => {
    const mockService = {
      processTransaction: jest.fn().mockResolvedValue(mockSuccessResponse),
      findAll: jest.fn().mockResolvedValue([mockTransaction]),
      findOne: jest.fn().mockResolvedValue(mockTransaction),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransactionsController],
      providers: [
        {
          provide: TransactionsService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<TransactionsController>(TransactionsController);
    service = module.get<TransactionsService>(TransactionsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('processWebhook', () => {
    it('should process a transaction', async () => {
      const dto = {
        cardNumber: 'CARD-001',
        amount: 50,
        transactionDate: '2026-02-02T10:30:00Z',
        stationId: 'STN-123',
        stationName: 'Shell Downtown',
      };
      const mockRequest = { requestId: 'req-123' } as any;

      const result = await controller.processWebhook(dto, mockRequest);

      expect(service.processTransaction).toHaveBeenCalledWith(dto, 'req-123');
      expect(result).toEqual(mockSuccessResponse);
    });
  });

  describe('findAll', () => {
    it('should return all transactions', async () => {
      const result = await controller.findAll();

      expect(service.findAll).toHaveBeenCalled();
      expect(result).toEqual([mockTransaction]);
    });
  });

  describe('findOne', () => {
    it('should return a transaction by id', async () => {
      const result = await controller.findOne('txn-1');

      expect(service.findOne).toHaveBeenCalledWith('txn-1');
      expect(result).toEqual(mockTransaction);
    });
  });
});
