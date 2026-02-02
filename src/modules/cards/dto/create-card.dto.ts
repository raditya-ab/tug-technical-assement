import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsUUID,
  IsPositive,
  MaxLength,
} from 'class-validator';

export class CreateCardDto {
  @ApiProperty({ description: 'Unique card number', example: 'CARD-001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  cardNumber: string;

  @ApiProperty({ description: 'Organization ID', example: 'uuid-string' })
  @IsUUID()
  @IsNotEmpty()
  organizationId: string;

  @ApiProperty({ description: 'Daily spending limit', example: 500.0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  dailyLimit: number;

  @ApiProperty({ description: 'Monthly spending limit', example: 5000.0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  monthlyLimit: number;
}
