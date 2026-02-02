import { Injectable, NotFoundException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { CustomLoggerService } from '../../common/logger/custom-logger.service';
import { Organization } from './entities/organization.entity';
import {
  CreateOrganizationDto,
  TopUpBalanceDto,
} from './dto/create-organization.dto';

@Injectable()
export class OrganizationsService {
  constructor(
    @InjectRepository(Organization)
    private readonly organizationRepository: Repository<Organization>,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly logger: CustomLoggerService,
  ) {
    this.logger.setContext('OrganizationsService');
  }

  async create(dto: CreateOrganizationDto): Promise<Organization> {
    this.logger.log({
      action: 'CREATE_ORGANIZATION',
      name: dto.name,
      balance: dto.balance,
    });

    const organization = this.organizationRepository.create({
      name: dto.name,
      balance: dto.balance || 0,
    });

    return this.organizationRepository.save(organization);
  }

  async findAll(): Promise<Organization[]> {
    return this.organizationRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Organization> {
    // Try cache first
    const cached = await this.cacheManager.get<Organization>(`org:${id}`);
    if (cached) {
      this.logger.debug({ action: 'CACHE_HIT', organizationId: id });
      return cached;
    }

    const organization = await this.organizationRepository.findOne({
      where: { id },
    });

    if (!organization) {
      throw new NotFoundException(`Organization with ID ${id} not found`);
    }

    // Cache the result
    await this.cacheManager.set(`org:${id}`, organization);

    return organization;
  }

  async topUpBalance(id: string, dto: TopUpBalanceDto): Promise<Organization> {
    const organization = await this.findOne(id);

    this.logger.log({
      action: 'TOP_UP_BALANCE',
      organizationId: id,
      previousBalance: organization.balance,
      amount: dto.amount,
    });

    organization.balance = Number(organization.balance) + dto.amount;
    const updated = await this.organizationRepository.save(organization);

    // Invalidate cache
    await this.cacheManager.del(`org:${id}`);

    this.logger.log({
      action: 'BALANCE_UPDATED',
      organizationId: id,
      newBalance: updated.balance,
    });

    return updated;
  }
}
