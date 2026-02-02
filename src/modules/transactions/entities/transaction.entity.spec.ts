import { Transaction } from './transaction.entity';

describe('Transaction Entity', () => {
  it('should create a transaction entity', () => {
    const txn = new Transaction();
    txn.id = 'txn-123';
    txn.cardId = 'card-123';
    txn.organizationId = 'org-123';
    txn.amount = 50;
    txn.stationId = 'STN-001';
    txn.stationName = 'Shell Downtown';
    txn.status = 'approved';
    txn.rejectionReason = null as any;
    txn.transactionDate = new Date();
    txn.createdAt = new Date();

    expect(txn.id).toBe('txn-123');
    expect(txn.cardId).toBe('card-123');
    expect(txn.organizationId).toBe('org-123');
    expect(txn.amount).toBe(50);
    expect(txn.status).toBe('approved');
  });

  it('should create a rejected transaction', () => {
    const txn = new Transaction();
    txn.id = 'txn-124';
    txn.status = 'rejected';
    txn.rejectionReason = 'daily_limit_exceeded';

    expect(txn.status).toBe('rejected');
    expect(txn.rejectionReason).toBe('daily_limit_exceeded');
  });

  it('should support all rejection reasons', () => {
    const txn = new Transaction();

    txn.rejectionReason = 'card_not_found';
    expect(txn.rejectionReason).toBe('card_not_found');

    txn.rejectionReason = 'card_inactive';
    expect(txn.rejectionReason).toBe('card_inactive');

    txn.rejectionReason = 'insufficient_balance';
    expect(txn.rejectionReason).toBe('insufficient_balance');

    txn.rejectionReason = 'monthly_limit_exceeded';
    expect(txn.rejectionReason).toBe('monthly_limit_exceeded');
  });
});
