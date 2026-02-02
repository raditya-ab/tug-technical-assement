import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateOrganizationDto,
  TopUpBalanceDto,
} from './create-organization.dto';

describe('CreateOrganizationDto', () => {
  it('should validate a valid DTO with name and balance', async () => {
    const dto = plainToInstance(CreateOrganizationDto, {
      name: 'Acme Corporation',
      balance: 10000,
    });

    const errors = await validate(dto);
    expect(errors.length).toBe(0);
  });

  it('should validate with only name (balance optional)', async () => {
    const dto = plainToInstance(CreateOrganizationDto, {
      name: 'Acme Corporation',
    });

    const errors = await validate(dto);
    expect(errors.length).toBe(0);
  });

  it('should fail validation without name', async () => {
    const dto = plainToInstance(CreateOrganizationDto, {
      balance: 10000,
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'name')).toBe(true);
  });

  it('should fail validation with negative balance', async () => {
    const dto = plainToInstance(CreateOrganizationDto, {
      name: 'Acme Corporation',
      balance: -100,
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'balance')).toBe(true);
  });
});

describe('TopUpBalanceDto', () => {
  it('should validate a valid DTO', async () => {
    const dto = plainToInstance(TopUpBalanceDto, {
      amount: 5000,
    });

    const errors = await validate(dto);
    expect(errors.length).toBe(0);
  });

  it('should fail validation with negative amount', async () => {
    const dto = plainToInstance(TopUpBalanceDto, {
      amount: -500,
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'amount')).toBe(true);
  });

  it('should fail validation with zero amount', async () => {
    const dto = plainToInstance(TopUpBalanceDto, {
      amount: 0,
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
