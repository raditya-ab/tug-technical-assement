import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConfigService } from '@nestjs/config';
import { NotFoundException } from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { Organization } from './entities/organization.entity';
import { CustomLoggerService } from '../../common/logger/custom-logger.service';

describe('OrganizationsService', () => {
  let service: OrganizationsService;
  let repository: Repository<Organization>;
  let cacheManager: any;

  const mockOrganization = {
    id: 'org-1',
    name: 'Acme Corp',
    balance: 10000,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockRepository = {
      create: jest.fn().mockImplementation((dto) => dto),
      save: jest
        .fn()
        .mockImplementation((entity) =>
          Promise.resolve({ id: 'org-1', ...entity }),
        ),
      find: jest.fn().mockResolvedValue([mockOrganization]),
      findOne: jest.fn().mockResolvedValue(mockOrganization),
    };

    cacheManager = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationsService,
        {
          provide: getRepositoryToken(Organization),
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

    service = module.get<OrganizationsService>(OrganizationsService);
    repository = module.get<Repository<Organization>>(
      getRepositoryToken(Organization),
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a new organization', async () => {
      const dto = { name: 'New Org', balance: 5000 };
      const result = await service.create(dto);

      expect(repository.create).toHaveBeenCalledWith({
        name: 'New Org',
        balance: 5000,
      });
      expect(repository.save).toHaveBeenCalled();
      expect(result).toHaveProperty('id');
    });

    it('should create organization with default balance 0', async () => {
      const dto = { name: 'New Org' };
      await service.create(dto);

      expect(repository.create).toHaveBeenCalledWith({
        name: 'New Org',
        balance: 0,
      });
    });
  });

  describe('findAll', () => {
    it('should return all organizations', async () => {
      const result = await service.findAll();

      expect(repository.find).toHaveBeenCalled();
      expect(result).toEqual([mockOrganization]);
    });
  });

  describe('findOne', () => {
    it('should return organization from cache if available', async () => {
      cacheManager.get.mockResolvedValueOnce(mockOrganization);

      const result = await service.findOne('org-1');

      expect(cacheManager.get).toHaveBeenCalledWith('org:org-1');
      expect(repository.findOne).not.toHaveBeenCalled();
      expect(result).toEqual(mockOrganization);
    });

    it('should return organization from database and cache it', async () => {
      const result = await service.findOne('org-1');

      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: 'org-1' },
      });
      expect(cacheManager.set).toHaveBeenCalledWith(
        'org:org-1',
        mockOrganization,
      );
      expect(result).toEqual(mockOrganization);
    });

    it('should throw NotFoundException when organization not found', async () => {
      (repository.findOne as jest.Mock).mockResolvedValueOnce(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('topUpBalance', () => {
    it('should add amount to organization balance', async () => {
      await service.topUpBalance('org-1', { amount: 500 });

      expect(repository.save).toHaveBeenCalled();
      expect(cacheManager.del).toHaveBeenCalledWith('org:org-1');
    });
  });
});
