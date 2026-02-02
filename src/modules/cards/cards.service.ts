import {
  Injectable,
  NotFoundException,
  ConflictException,
  Inject,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { CustomLoggerService } from '../../common/logger/custom-logger.service';
import { Card } from './entities/card.entity';
import { CreateCardDto } from './dto/create-card.dto';

@Injectable()
export class CardsService {
  constructor(
    @InjectRepository(Card)
    private readonly cardRepository: Repository<Card>,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly logger: CustomLoggerService,
  ) {
    this.logger.setContext('CardsService');
  }

  async create(dto: CreateCardDto): Promise<Card> {
    this.logger.log({
      action: 'CREATE_CARD',
      cardNumber: dto.cardNumber,
      organizationId: dto.organizationId,
    });

    // Check if card number already exists
    const existing = await this.cardRepository.findOne({
      where: { cardNumber: dto.cardNumber },
    });

    if (existing) {
      throw new ConflictException(
        `Card with number ${dto.cardNumber} already exists`,
      );
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const card = this.cardRepository.create({
      cardNumber: dto.cardNumber,
      organizationId: dto.organizationId,
      dailyLimit: dto.dailyLimit,
      monthlyLimit: dto.monthlyLimit,
      dailyUsage: 0,
      monthlyUsage: 0,
      lastDailyReset: today,
      lastMonthlyReset: thisMonth,
      isActive: true,
    });

    return this.cardRepository.save(card);
  }

  async findAll(): Promise<Card[]> {
    return this.cardRepository.find({
      relations: ['organization'],
      order: { createdAt: 'DESC' },
    });
  }

  async findByCardNumber(cardNumber: string): Promise<Card> {
    // Try cache first
    const cached = await this.cacheManager.get<Card>(`card:${cardNumber}`);
    if (cached) {
      this.logger.debug({ action: 'CACHE_HIT', cardNumber });
      return cached;
    }

    const card = await this.cardRepository.findOne({
      where: { cardNumber },
      relations: ['organization'],
    });

    if (!card) {
      throw new NotFoundException(`Card with number ${cardNumber} not found`);
    }

    // Cache the result
    await this.cacheManager.set(`card:${cardNumber}`, card);

    return card;
  }

  async findOne(id: string): Promise<Card> {
    const card = await this.cardRepository.findOne({
      where: { id },
      relations: ['organization'],
    });

    if (!card) {
      throw new NotFoundException(`Card with ID ${id} not found`);
    }

    return card;
  }

  async deactivate(cardNumber: string): Promise<Card> {
    const card = await this.findByCardNumber(cardNumber);

    this.logger.log({
      action: 'DEACTIVATE_CARD',
      cardNumber,
      cardId: card.id,
    });

    card.isActive = false;
    const updated = await this.cardRepository.save(card);

    // Invalidate cache
    await this.cacheManager.del(`card:${cardNumber}`);

    return updated;
  }
}
