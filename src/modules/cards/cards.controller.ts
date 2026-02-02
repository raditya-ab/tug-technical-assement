import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { CardsService } from './cards.service';
import { CreateCardDto } from './dto/create-card.dto';
import { Card } from './entities/card.entity';

@ApiTags('cards')
@Controller('cards')
export class CardsController {
  constructor(private readonly cardsService: CardsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new card' })
  @ApiBody({ type: CreateCardDto })
  @ApiResponse({ status: 201, description: 'Card created' })
  @ApiResponse({ status: 409, description: 'Card number already exists' })
  async create(@Body() dto: CreateCardDto): Promise<Card> {
    return this.cardsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all cards' })
  @ApiResponse({ status: 200, description: 'List of cards' })
  async findAll(): Promise<Card[]> {
    return this.cardsService.findAll();
  }

  @Get(':cardNumber')
  @ApiOperation({ summary: 'Get card by card number' })
  @ApiResponse({ status: 200, description: 'Card details' })
  @ApiResponse({ status: 404, description: 'Card not found' })
  async findByCardNumber(
    @Param('cardNumber') cardNumber: string,
  ): Promise<Card> {
    return this.cardsService.findByCardNumber(cardNumber);
  }
}
