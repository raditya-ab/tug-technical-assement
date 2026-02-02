import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsDateString,
  IsOptional,
  MaxLength,
  Min,
} from 'class-validator';

export class ProcessTransactionDto {
  @ApiProperty({
    description: 'Card number',
    example: 'CARD-001',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  cardNumber: string;

  @ApiProperty({
    description: 'Transaction amount (must be positive)',
    example: 50.0,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Min(0.01)
  amount: number;

  @ApiProperty({
    description: 'Transaction date/time in ISO 8601 format',
    example: '2025-02-02T10:30:00Z',
  })
  @IsDateString()
  @IsNotEmpty()
  transactionDate: string;

  @ApiProperty({
    description: 'Petrol station ID',
    example: 'STN-123',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  stationId?: string;

  @ApiProperty({
    description: 'Petrol station name',
    example: 'Shell Downtown',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  stationName?: string;
}
