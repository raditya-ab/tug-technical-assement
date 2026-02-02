import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { Transaction } from './entities/transaction.entity';
import { TransactionEventListeners } from './events/transaction.listeners';
import { Card } from '../cards/entities/card.entity';
import { Organization } from '../organizations/entities/organization.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Transaction, Card, Organization])],
  controllers: [TransactionsController],
  providers: [TransactionsService, TransactionEventListeners],
  exports: [TransactionsService],
})
export class TransactionsModule {}
