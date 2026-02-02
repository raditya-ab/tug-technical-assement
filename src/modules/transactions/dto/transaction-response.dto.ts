import { ApiProperty } from '@nestjs/swagger';

export class TransactionSuccessResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'uuid-string' })
  transactionId: string;

  @ApiProperty({ example: 'approved' })
  status: 'approved';

  @ApiProperty({ example: 950.0 })
  remainingBalance: number;

  @ApiProperty({ example: 150.0 })
  cardDailyRemaining: number;

  @ApiProperty({ example: 450.0 })
  cardMonthlyRemaining: number;
}

export class TransactionRejectedResponseDto {
  @ApiProperty({ example: false })
  success: boolean;

  @ApiProperty({ example: 'uuid-string' })
  transactionId: string;

  @ApiProperty({ example: 'rejected' })
  status: 'rejected';

  @ApiProperty({
    example: 'daily_limit_exceeded',
    enum: [
      'card_not_found',
      'card_inactive',
      'insufficient_balance',
      'daily_limit_exceeded',
      'monthly_limit_exceeded',
    ],
  })
  reason: string;

  @ApiProperty({
    example: 'Transaction would exceed card daily spending limit',
  })
  message: string;
}

export type TransactionResponseDto =
  | TransactionSuccessResponseDto
  | TransactionRejectedResponseDto;
