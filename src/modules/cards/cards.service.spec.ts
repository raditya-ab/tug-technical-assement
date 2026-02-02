import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConfigService } from '@nestjs/config';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { CardsService } from './cards.service';
import { Card } from './entities/card.entity';
import { CustomLoggerService } from '../../common/logger/custom-logger.service';

describe('CardsService', () => {
  let service: CardsService;
  let repository: Repository<Card>;
  let cacheManager: any;

  const mockCard = {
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
    const mockRepository = {
      create: jest.fn().mockImplementation((dto) => dto),
      save: jest
        .fn()
        .mockImplementation((entity) =>
          Promise.resolve({ id: 'card-1', ...entity }),
        ),
      find: jest.fn().mockResolvedValue([mockCard]),
      findOne: jest.fn().mockResolvedValue(mockCard),
    };

    cacheManager = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CardsService,
        {
          provide: getRepositoryToken(Card),
          useValue: mockRepository,
        },
        {
          provide: CACHE_MANAGER,
          useValue: cacheManager,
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

    service = module.get<CardsService>(CardsService);
    repository = module.get<Repository<Card>>(getRepositoryToken(Card));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a new card', async () => {
      (repository.findOne as jest.Mock).mockResolvedValueOnce(null);

      const dto = {
        cardNumber: 'CARD-NEW',
        organizationId: 'org-1',
        dailyLimit: 500,
        monthlyLimit: 5000,
      };
      const result = await service.create(dto);

      expect(repository.create).toHaveBeenCalled();
      expect(repository.save).toHaveBeenCalled();
      expect(result).toHaveProperty('id');
    });

    it('should throw ConflictException when card number exists', async () => {
      const dto = {
        cardNumber: 'CARD-001',
        organizationId: 'org-1',
        dailyLimit: 500,
        monthlyLimit: 5000,
      };

      await expect(service.create(dto)).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('should return all cards', async () => {
      const result = await service.findAll();

      expect(repository.find).toHaveBeenCalled();
      expect(result).toEqual([mockCard]);
    });
  });

  describe('findByCardNumber', () => {
    it('should return card from cache if available', async () => {
      cacheManager.get.mockResolvedValueOnce(mockCard);

      const result = await service.findByCardNumber('CARD-001');

      expect(cacheManager.get).toHaveBeenCalledWith('card:CARD-001');
      expect(repository.findOne).not.toHaveBeenCalled();
      expect(result).toEqual(mockCard);
    });

    it('should return card from database and cache it', async () => {
      const result = await service.findByCardNumber('CARD-001');

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { cardNumber: 'CARD-001' },
        relations: ['organization'],
      });
      expect(cacheManager.set).toHaveBeenCalledWith('card:CARD-001', mockCard);
      expect(result).toEqual(mockCard);
    });

    it('should throw NotFoundException when card not found', async () => {
      (repository.findOne as jest.Mock).mockResolvedValueOnce(null);

      await expect(service.findByCardNumber('INVALID')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findOne', () => {
    it('should return card by id', async () => {
      const result = await service.findOne('card-1');

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: 'card-1' },
        relations: ['organization'],
      });
      expect(result).toEqual(mockCard);
    });

    it('should throw NotFoundException when card not found', async () => {
      (repository.findOne as jest.Mock).mockResolvedValueOnce(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('deactivate', () => {
    it('should deactivate a card', async () => {
      await service.deactivate('CARD-001');

      expect(repository.save).toHaveBeenCalled();
      expect(cacheManager.del).toHaveBeenCalledWith('card:CARD-001');
    });
  });
});
