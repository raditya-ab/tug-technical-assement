import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { Request } from 'express';
import { TransactionsService } from './transactions.service';
import { ProcessTransactionDto } from './dto/process-transaction.dto';
import {
  TransactionSuccessResponseDto,
  TransactionRejectedResponseDto,
} from './dto/transaction-response.dto';
import { Transaction } from './entities/transaction.entity';

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Process fuel transaction from petrol station' })
  @ApiBody({ type: ProcessTransactionDto })
  @ApiResponse({
    status: 200,
    description: 'Transaction processed (approved or rejected)',
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  async processWebhook(
    @Body() dto: ProcessTransactionDto,
    @Req() req: Request,
  ): Promise<TransactionSuccessResponseDto | TransactionRejectedResponseDto> {
    return this.transactionsService.processTransaction(dto, req.requestId);
  }

  @Get()
  @ApiOperation({ summary: 'List all transactions' })
  @ApiResponse({ status: 200, description: 'List of transactions' })
  async findAll(): Promise<Transaction[]> {
    return this.transactionsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get transaction by ID' })
  @ApiResponse({ status: 200, description: 'Transaction details' })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  async findOne(@Param('id') id: string): Promise<Transaction | null> {
    return this.transactionsService.findOne(id);
  }
}
