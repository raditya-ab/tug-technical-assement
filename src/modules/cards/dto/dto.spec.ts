import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateCardDto } from './create-card.dto';

describe('CreateCardDto', () => {
  it('should validate a valid DTO', async () => {
    const dto = plainToInstance(CreateCardDto, {
      cardNumber: 'CARD-001',
      organizationId: '123e4567-e89b-12d3-a456-426614174000',
      dailyLimit: 500,
      monthlyLimit: 5000,
    });

    const errors = await validate(dto);
    expect(errors.length).toBe(0);
  });

  it('should fail validation without cardNumber', async () => {
    const dto = plainToInstance(CreateCardDto, {
      organizationId: '123e4567-e89b-12d3-a456-426614174000',
      dailyLimit: 500,
      monthlyLimit: 5000,
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'cardNumber')).toBe(true);
  });

  it('should fail validation with invalid organizationId', async () => {
    const dto = plainToInstance(CreateCardDto, {
      cardNumber: 'CARD-001',
      organizationId: 'invalid-uuid',
      dailyLimit: 500,
      monthlyLimit: 5000,
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'organizationId')).toBe(true);
  });

  it('should fail validation with negative dailyLimit', async () => {
    const dto = plainToInstance(CreateCardDto, {
      cardNumber: 'CARD-001',
      organizationId: '123e4567-e89b-12d3-a456-426614174000',
      dailyLimit: -500,
      monthlyLimit: 5000,
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'dailyLimit')).toBe(true);
  });

  it('should fail validation with negative monthlyLimit', async () => {
    const dto = plainToInstance(CreateCardDto, {
      cardNumber: 'CARD-001',
      organizationId: '123e4567-e89b-12d3-a456-426614174000',
      dailyLimit: 500,
      monthlyLimit: -5000,
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'monthlyLimit')).toBe(true);
  });
});
