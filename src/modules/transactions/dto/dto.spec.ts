import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ProcessTransactionDto } from './process-transaction.dto';
import {
  TransactionSuccessResponseDto,
  TransactionRejectedResponseDto,
} from './transaction-response.dto';

describe('ProcessTransactionDto', () => {
  it('should validate a valid DTO', async () => {
    const dto = plainToInstance(ProcessTransactionDto, {
      cardNumber: 'CARD-001',
      amount: 50.0,
      transactionDate: '2026-02-02T10:30:00Z',
      stationId: 'STN-123',
      stationName: 'Shell Downtown',
    });

    const errors = await validate(dto);
    expect(errors.length).toBe(0);
  });

  it('should fail validation without cardNumber', async () => {
    const dto = plainToInstance(ProcessTransactionDto, {
      amount: 50.0,
      transactionDate: '2026-02-02T10:30:00Z',
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'cardNumber')).toBe(true);
  });

  it('should fail validation with negative amount', async () => {
    const dto = plainToInstance(ProcessTransactionDto, {
      cardNumber: 'CARD-001',
      amount: -50.0,
      transactionDate: '2026-02-02T10:30:00Z',
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'amount')).toBe(true);
  });

  it('should fail validation with invalid date format', async () => {
    const dto = plainToInstance(ProcessTransactionDto, {
      cardNumber: 'CARD-001',
      amount: 50.0,
      transactionDate: 'invalid-date',
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'transactionDate')).toBe(true);
  });

  it('should allow optional stationId and stationName', async () => {
    const dto = plainToInstance(ProcessTransactionDto, {
      cardNumber: 'CARD-001',
      amount: 50.0,
      transactionDate: '2026-02-02T10:30:00Z',
    });

    const errors = await validate(dto);
    expect(errors.length).toBe(0);
  });
});

describe('TransactionSuccessResponseDto', () => {
  it('should create a success response', () => {
    const response = new TransactionSuccessResponseDto();
    response.success = true;
    response.transactionId = 'txn-123';
    response.status = 'approved';
    response.remainingBalance = 9950;
    response.cardDailyRemaining = 450;
    response.cardMonthlyRemaining = 4950;

    expect(response.success).toBe(true);
    expect(response.status).toBe('approved');
    expect(response.remainingBalance).toBe(9950);
  });
});

describe('TransactionRejectedResponseDto', () => {
  it('should create a rejection response', () => {
    const response = new TransactionRejectedResponseDto();
    response.success = false;
    response.transactionId = 'txn-123';
    response.status = 'rejected';
    response.reason = 'daily_limit_exceeded';
    response.message = 'Transaction would exceed card daily spending limit';

    expect(response.success).toBe(false);
    expect(response.status).toBe('rejected');
    expect(response.reason).toBe('daily_limit_exceeded');
  });
});
