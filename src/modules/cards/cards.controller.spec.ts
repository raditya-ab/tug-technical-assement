import { Test, TestingModule } from '@nestjs/testing';
import { CardsController } from './cards.controller';
import { CardsService } from './cards.service';
import { Card } from './entities/card.entity';

describe('CardsController', () => {
  let controller: CardsController;
  let service: CardsService;

  const mockCard: Partial<Card> = {
    id: 'card-1',
    cardNumber: 'CARD-001',
    organizationId: 'org-1',
    dailyLimit: 500,
    monthlyLimit: 5000,
    dailyUsage: 0,
    monthlyUsage: 0,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockService = {
      create: jest.fn().mockResolvedValue(mockCard),
      findAll: jest.fn().mockResolvedValue([mockCard]),
      findByCardNumber: jest.fn().mockResolvedValue(mockCard),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CardsController],
      providers: [
        {
          provide: CardsService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<CardsController>(CardsController);
    service = module.get<CardsService>(CardsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a card', async () => {
      const dto = {
        cardNumber: 'CARD-NEW',
        organizationId: 'org-1',
        dailyLimit: 500,
        monthlyLimit: 5000,
      };
      const result = await controller.create(dto);

      expect(service.create).toHaveBeenCalledWith(dto);
      expect(result).toEqual(mockCard);
    });
  });

  describe('findAll', () => {
    it('should return all cards', async () => {
      const result = await controller.findAll();

      expect(service.findAll).toHaveBeenCalled();
      expect(result).toEqual([mockCard]);
    });
  });

  describe('findByCardNumber', () => {
    it('should return a card by card number', async () => {
      const result = await controller.findByCardNumber('CARD-001');

      expect(service.findByCardNumber).toHaveBeenCalledWith('CARD-001');
      expect(result).toEqual(mockCard);
    });
  });
});
