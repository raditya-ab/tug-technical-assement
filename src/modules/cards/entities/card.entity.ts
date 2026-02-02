import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { Organization } from '../../organizations/entities/organization.entity';
import { Transaction } from '../../transactions/entities/transaction.entity';

@Entity('cards')
export class Card {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'card_number', type: 'varchar', length: 20, unique: true })
  cardNumber: string;

  @Index()
  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'daily_limit', type: 'decimal', precision: 15, scale: 2 })
  dailyLimit: number;

  @Column({ name: 'monthly_limit', type: 'decimal', precision: 15, scale: 2 })
  monthlyLimit: number;

  @Column({
    name: 'daily_usage',
    type: 'decimal',
    precision: 15,
    scale: 2,
    default: 0,
  })
  dailyUsage: number;

  @Column({
    name: 'monthly_usage',
    type: 'decimal',
    precision: 15,
    scale: 2,
    default: 0,
  })
  monthlyUsage: number;

  @Column({ name: 'last_daily_reset', type: 'date', nullable: true })
  lastDailyReset: Date;

  @Column({ name: 'last_monthly_reset', type: 'date', nullable: true })
  lastMonthlyReset: Date;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Organization, (organization) => organization.cards)
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;

  @OneToMany(() => Transaction, (transaction) => transaction.card)
  transactions: Transaction[];
}
