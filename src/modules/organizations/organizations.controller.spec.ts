import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { Organization } from './entities/organization.entity';

describe('OrganizationsController', () => {
  let controller: OrganizationsController;
  let service: OrganizationsService;

  const mockOrganization: Partial<Organization> = {
    id: 'org-1',
    name: 'Acme Corp',
    balance: 10000,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockService = {
      create: jest.fn().mockResolvedValue(mockOrganization),
      findAll: jest.fn().mockResolvedValue([mockOrganization]),
      findOne: jest.fn().mockResolvedValue(mockOrganization),
      topUpBalance: jest
        .fn()
        .mockResolvedValue({ ...mockOrganization, balance: 15000 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationsController],
      providers: [
        {
          provide: OrganizationsService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<OrganizationsController>(OrganizationsController);
    service = module.get<OrganizationsService>(OrganizationsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create an organization', async () => {
      const dto = { name: 'New Org', balance: 5000 };
      const result = await controller.create(dto);

      expect(service.create).toHaveBeenCalledWith(dto);
      expect(result).toEqual(mockOrganization);
    });
  });

  describe('findAll', () => {
    it('should return all organizations', async () => {
      const result = await controller.findAll();

      expect(service.findAll).toHaveBeenCalled();
      expect(result).toEqual([mockOrganization]);
    });
  });

  describe('findOne', () => {
    it('should return an organization by id', async () => {
      const result = await controller.findOne('org-1');

      expect(service.findOne).toHaveBeenCalledWith('org-1');
      expect(result).toEqual(mockOrganization);
    });
  });

  describe('topUpBalance', () => {
    it('should top up organization balance', async () => {
      const result = await controller.topUpBalance('org-1', { amount: 5000 });

      expect(service.topUpBalance).toHaveBeenCalledWith('org-1', {
        amount: 5000,
      });
      expect(result.balance).toBe(15000);
    });
  });
});
