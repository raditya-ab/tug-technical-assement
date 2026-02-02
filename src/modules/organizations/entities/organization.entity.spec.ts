import { Organization } from './organization.entity';

describe('Organization Entity', () => {
  it('should create an organization entity', () => {
    const org = new Organization();
    org.id = 'org-123';
    org.name = 'Acme Corporation';
    org.balance = 10000;
    org.createdAt = new Date();
    org.updatedAt = new Date();

    expect(org.id).toBe('org-123');
    expect(org.name).toBe('Acme Corporation');
    expect(org.balance).toBe(10000);
  });

  it('should have relations defined', () => {
    const org = new Organization();
    org.cards = [];
    org.transactions = [];

    expect(org.cards).toEqual([]);
    expect(org.transactions).toEqual([]);
  });
});
