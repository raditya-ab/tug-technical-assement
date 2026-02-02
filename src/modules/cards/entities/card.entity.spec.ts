import { Card } from './card.entity';

describe('Card Entity', () => {
  it('should create a card entity', () => {
    const card = new Card();
    card.id = 'card-123';
    card.cardNumber = 'CARD-001';
    card.organizationId = 'org-123';
    card.dailyLimit = 500;
    card.monthlyLimit = 5000;
    card.dailyUsage = 100;
    card.monthlyUsage = 1000;
    card.isActive = true;
    card.lastDailyReset = new Date();
    card.lastMonthlyReset = new Date();
    card.createdAt = new Date();
    card.updatedAt = new Date();

    expect(card.id).toBe('card-123');
    expect(card.cardNumber).toBe('CARD-001');
    expect(card.organizationId).toBe('org-123');
    expect(card.dailyLimit).toBe(500);
    expect(card.monthlyLimit).toBe(5000);
    expect(card.dailyUsage).toBe(100);
    expect(card.monthlyUsage).toBe(1000);
    expect(card.isActive).toBe(true);
  });

  it('should have relations defined', () => {
    const card = new Card();
    card.transactions = [];

    expect(card.transactions).toEqual([]);
  });
});
