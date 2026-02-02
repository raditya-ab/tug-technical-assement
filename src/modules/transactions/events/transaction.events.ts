export class TransactionApprovedEvent {
  constructor(
    public readonly transactionId: string,
    public readonly cardId: string,
    public readonly organizationId: string,
    public readonly amount: number,
    public readonly newBalance: number,
    public readonly cardNumber: string,
    public readonly stationId?: string,
  ) {}
}

export class TransactionRejectedEvent {
  constructor(
    public readonly transactionId: string,
    public readonly cardId: string,
    public readonly organizationId: string,
    public readonly amount: number,
    public readonly reason: string,
    public readonly cardNumber: string,
    public readonly stationId?: string,
  ) {}
}

export class UsageResetEvent {
  constructor(
    public readonly cardId: string,
    public readonly cardNumber: string,
    public readonly resetType: 'daily' | 'monthly' | 'both',
    public readonly previousDailyUsage?: number,
    public readonly previousMonthlyUsage?: number,
  ) {}
}
