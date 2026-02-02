import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Organization } from '../../organizations/entities/organization.entity';
import { Card } from '../../cards/entities/card.entity';

export type TransactionStatus = 'approved' | 'rejected';

export type RejectionReason =
  | 'card_not_found'
  | 'card_inactive'
  | 'insufficient_balance'
  | 'daily_limit_exceeded'
  | 'monthly_limit_exceeded';

@Entity('transactions')
export class Transaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'card_id', type: 'uuid' })
  cardId: string;

  @Index()
  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ type: 'decimal', precision: 15, scale: 2 })
  amount: number;

  @Column({ name: 'station_id', type: 'varchar', length: 100, nullable: true })
  stationId: string;

  @Column({
    name: 'station_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  stationName: string;

  @Index()
  @Column({ type: 'varchar', length: 20 })
  status: TransactionStatus;

  @Column({
    name: 'rejection_reason',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  rejectionReason: RejectionReason;

  @Index()
  @Column({ name: 'transaction_date', type: 'timestamp' })
  transactionDate: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Card, (card) => card.transactions)
  @JoinColumn({ name: 'card_id' })
  card: Card;

  @ManyToOne(() => Organization, (organization) => organization.transactions)
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;
}
