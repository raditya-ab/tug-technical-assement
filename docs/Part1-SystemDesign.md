# Part 1: System Design

## MyFuel Fleet Management System

**Technical Assessment Submission**

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Flow Diagram](#1-flow-diagram)
3. [Entity-Relationship Diagram](#2-entity-relationship-diagram-erd)
4. [System Architecture](#3-system-architecture-design)
5. [Scalability Considerations](#4-scalability-considerations)
6. [Future Extensions](#5-future-extensions)

---

## Executive Summary

This document presents the system design for Fast-Logic's MyFuel fleet management transaction processing service. The design addresses the core business requirements:

- **Organizations** maintain prepaid balance accounts
- **Cards** issued to organizations have daily/monthly spending limits
- **Transactions** are validated against balance and limits before approval
- Spending limits reset at the start of each new day/month

---

## 1. Flow Diagram

The following diagram illustrates the complete transaction processing flow from petrol station webhook to final response.

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                            TRANSACTION PROCESSING FLOW                                   │
└─────────────────────────────────────────────────────────────────────────────────────────┘

    ┌──────────────┐
    │   PETROL     │
    │   STATION    │
    └──────┬───────┘
           │
           │ POST /api/v1/transactions/webhook
           │ {cardNumber, amount, transactionDate, stationId, stationName}
           ▼
    ┌──────────────┐
    │   WEBHOOK    │
    │   ENDPOINT   │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐     No      ┌──────────────┐
    │  VALIDATE    │────────────►│   RETURN     │
    │  INPUT DTO   │             │   400 ERROR  │
    └──────┬───────┘             └──────────────┘
           │ Yes
           ▼
    ┌──────────────┐
    │  START DB    │
    │  TRANSACTION │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐     No      ┌──────────────┐
    │  FIND CARD   │────────────►│   REJECT:    │
    │  (WITH LOCK) │             │  card_not_   │
    └──────┬───────┘             │  found       │
           │ Yes                 └──────────────┘
           ▼
    ┌──────────────┐     No      ┌──────────────┐
    │  CARD IS     │────────────►│   REJECT:    │
    │  ACTIVE?     │             │  card_       │
    └──────┬───────┘             │  inactive    │
           │ Yes                 └──────────────┘
           ▼
    ┌──────────────┐
    │  FIND ORG    │
    │  (WITH LOCK) │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │  RESET USAGE │
    │  IF NEW DAY/ │
    │  MONTH       │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐     No      ┌──────────────┐
    │  ORG BALANCE │────────────►│   REJECT:    │
    │  >= AMOUNT?  │             │  insufficient│
    └──────┬───────┘             │  _balance    │
           │ Yes                 └──────────────┘
           ▼
    ┌──────────────┐     No      ┌──────────────┐
    │  DAILY USAGE │────────────►│   REJECT:    │
    │  + AMOUNT    │             │  daily_limit │
    │  <= LIMIT?   │             │  _exceeded   │
    └──────┬───────┘             └──────────────┘
           │ Yes
           ▼
    ┌──────────────┐     No      ┌──────────────┐
    │ MONTHLY USAGE│────────────►│   REJECT:    │
    │  + AMOUNT    │             │  monthly_    │
    │  <= LIMIT?   │             │  limit_      │
    └──────┬───────┘             │  exceeded    │
           │ Yes                 └──────────────┘
           ▼
    ┌──────────────┐
    │  DEDUCT ORG  │
    │  BALANCE     │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │  UPDATE CARD │
    │  DAILY &     │
    │  MONTHLY     │
    │  USAGE       │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │  CREATE TXN  │
    │  RECORD      │
    │  (APPROVED)  │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │  COMMIT DB   │
    │  TRANSACTION │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │  EMIT EVENT  │
    │  (ASYNC)     │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │  RETURN      │
    │  SUCCESS     │
    │  RESPONSE    │
    └──────────────┘
```

### Key Flow Characteristics

1. **Input Validation**: All incoming requests are validated using DTOs with class-validator
2. **Pessimistic Locking**: Card and Organization are locked with `SELECT FOR UPDATE` to prevent race conditions
3. **Lock Order**: Card is always locked before Organization to prevent deadlocks
4. **Automatic Resets**: Daily/monthly usage counters are reset when a new period is detected
5. **Event-Driven**: Side effects (cache invalidation, logging) are handled via events after commit

---

## 2. Entity-Relationship Diagram (ERD)

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                          ENTITY-RELATIONSHIP DIAGRAM                                     │
└─────────────────────────────────────────────────────────────────────────────────────────┘

    ┌─────────────────────────────────────────┐
    │             ORGANIZATION                 │
    ├─────────────────────────────────────────┤
    │ PK │ id: UUID                           │
    ├────┼────────────────────────────────────┤
    │    │ name: VARCHAR(255) NOT NULL        │
    │    │ balance: DECIMAL(15,2) DEFAULT 0   │
    │    │ created_at: TIMESTAMP              │
    │    │ updated_at: TIMESTAMP              │
    └────┴───────────────┬────────────────────┘
                         │
                         │ 1
                         │
                         │
                         │ N
                         ▼
    ┌─────────────────────────────────────────┐
    │                 CARD                     │
    ├─────────────────────────────────────────┤
    │ PK │ id: UUID                           │
    ├────┼────────────────────────────────────┤
    │ FK │ organization_id: UUID NOT NULL     │───────────┐
    ├────┼────────────────────────────────────┤           │
    │ UK │ card_number: VARCHAR(20) NOT NULL  │           │
    ├────┼────────────────────────────────────┤           │
    │    │ daily_limit: DECIMAL(15,2)         │           │
    │    │ monthly_limit: DECIMAL(15,2)       │           │
    │    │ daily_usage: DECIMAL(15,2) DEF 0   │           │
    │    │ monthly_usage: DECIMAL(15,2) DEF 0 │           │
    │    │ last_daily_reset: DATE             │           │
    │    │ last_monthly_reset: DATE           │           │
    │    │ is_active: BOOLEAN DEFAULT true    │           │
    │    │ created_at: TIMESTAMP              │           │
    │    │ updated_at: TIMESTAMP              │           │
    └────┴───────────────┬────────────────────┘           │
                         │                                │
                         │ 1                              │
                         │                                │
                         │                                │
                         │ N                              │
                         ▼                                │
    ┌─────────────────────────────────────────┐           │
    │              TRANSACTION                 │           │
    ├─────────────────────────────────────────┤           │
    │ PK │ id: UUID                           │           │
    ├────┼────────────────────────────────────┤           │
    │ FK │ card_id: UUID NOT NULL             │───────────┘
    │ FK │ organization_id: UUID NOT NULL     │
    ├────┼────────────────────────────────────┤
    │    │ amount: DECIMAL(15,2) NOT NULL     │
    │    │ station_id: VARCHAR(100)           │
    │    │ station_name: VARCHAR(255)         │
    │    │ status: VARCHAR(20) NOT NULL       │
    │    │ rejection_reason: VARCHAR(100)     │
    │    │ transaction_date: TIMESTAMP        │
    │    │ created_at: TIMESTAMP              │
    └────┴────────────────────────────────────┘
```

### Entity Descriptions

#### Organization

- Central entity representing a company/fleet that uses the MyFuel service
- Maintains a prepaid **balance** that transactions are deducted from
- Can own multiple cards

#### Card

- Belongs to exactly one organization
- Has unique **card_number** used for identification at petrol stations
- Maintains **daily_limit** and **monthly_limit** spending caps
- Tracks **daily_usage** and **monthly_usage** counters
- **last_daily_reset** and **last_monthly_reset** track when counters were last zeroed
- Can be deactivated via **is_active** flag

#### Transaction

- Records every transaction attempt (approved or rejected)
- References both the **card** and **organization** for denormalization/reporting
- **status**: 'approved' or 'rejected'
- **rejection_reason**: explains why transaction was rejected (if applicable)

### Database Indexes

```sql
CREATE INDEX idx_cards_card_number ON cards(card_number);
CREATE INDEX idx_cards_organization_id ON cards(organization_id);
CREATE INDEX idx_transactions_card_id ON transactions(card_id);
CREATE INDEX idx_transactions_organization_id ON transactions(organization_id);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_date ON transactions(transaction_date);
```

---

## 3. System Architecture Design

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              SYSTEM ARCHITECTURE                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘

                              ┌─────────────────┐
                              │  PETROL STATION │
                              │    (External)   │
                              └────────┬────────┘
                                       │
                                       │ HTTPS POST
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│                                    API LAYER                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐ │
│  │                              NestJS Application                                      │ │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐                      │ │
│  │  │   Validation    │  │   Request       │  │   Logging       │                      │ │
│  │  │   Pipe          │  │   Logger MW     │  │   Interceptor   │                      │ │
│  │  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘                      │ │
│  │           │                    │                    │                                │ │
│  │           └────────────────────┼────────────────────┘                                │ │
│  │                                ▼                                                     │ │
│  │  ┌─────────────────────────────────────────────────────────────────────────────────┐│ │
│  │  │                            CONTROLLERS                                          ││ │
│  │  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐                  ││ │
│  │  │  │  Transactions   │  │  Organizations  │  │     Cards       │                  ││ │
│  │  │  │  Controller     │  │  Controller     │  │   Controller    │                  ││ │
│  │  │  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘                  ││ │
│  │  └───────────┼────────────────────┼────────────────────┼────────────────────────────┘│ │
│  │              │                    │                    │                             │ │
│  │              ▼                    ▼                    ▼                             │ │
│  │  ┌─────────────────────────────────────────────────────────────────────────────────┐│ │
│  │  │                              SERVICES                                           ││ │
│  │  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐                  ││ │
│  │  │  │  Transactions   │  │  Organizations  │  │     Cards       │                  ││ │
│  │  │  │  Service        │  │  Service        │  │   Service       │                  ││ │
│  │  │  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘                  ││ │
│  │  └───────────┼────────────────────┼────────────────────┼────────────────────────────┘│ │
│  │              │                    │                    │                             │ │
│  │              └────────────────────┼────────────────────┘                             │ │
│  │                                   ▼                                                  │ │
│  │  ┌─────────────────────────────────────────────────────────────────────────────────┐│ │
│  │  │                           EVENT EMITTER                                         ││ │
│  │  │  ┌─────────────────────────────────────────────────────────────────────────┐    ││ │
│  │  │  │  TransactionApprovedEvent │ TransactionRejectedEvent │ UsageResetEvent  │    ││ │
│  │  │  └─────────────────────────────────────────────────────────────────────────┘    ││ │
│  │  └─────────────────────────────────────────────────────────────────────────────────┘│ │
│  └─────────────────────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────────────────┘
                                       │
           ┌───────────────────────────┼───────────────────────────┐
           │                           │                           │
           ▼                           ▼                           ▼
┌─────────────────────┐    ┌─────────────────────┐    ┌─────────────────────┐
│    PostgreSQL 15    │    │      Redis 7        │    │   Event Listeners   │
│                     │    │                     │    │                     │
│  ┌───────────────┐  │    │  ┌───────────────┐  │    │  ┌───────────────┐  │
│  │ organizations │  │    │  │   Card Cache  │  │    │  │ Cache         │  │
│  ├───────────────┤  │    │  ├───────────────┤  │    │  │ Invalidation  │  │
│  │    cards      │  │    │  │   Org Cache   │  │    │  ├───────────────┤  │
│  ├───────────────┤  │    │  └───────────────┘  │    │  │ Audit Logging │  │
│  │ transactions  │  │    │                     │    │  └───────────────┘  │
│  └───────────────┘  │    │  TTL: 300 seconds   │    │                     │
│                     │    │                     │    │                     │
│  Row-Level Locking  │    │                     │    │                     │
│  FOR UPDATE         │    │                     │    │                     │
└─────────────────────┘    └─────────────────────┘    └─────────────────────┘
```

### Architecture Components

#### API Layer (NestJS)

- **Validation Pipe**: Validates all incoming requests using class-validator DTOs
- **Request Logger Middleware**: Logs every HTTP request with timing and request IDs
- **Logging Interceptor**: Logs controller method execution
- **Controllers**: Handle HTTP routing and response formatting
- **Services**: Contain business logic, transaction management, and validation

#### Data Layer

- **PostgreSQL 15**: Primary data store with ACID compliance
  - Row-level locking (`SELECT FOR UPDATE`) for concurrent transaction safety
  - Indexed columns for efficient querying
- **Redis 7**: Caching layer for frequently accessed data
  - Card lookups cached with 300s TTL
  - Organization balance cached with automatic invalidation

#### Event System

- **EventEmitter**: Decouples side effects from main transaction flow
- Events emitted after successful commits
- Listeners handle cache invalidation, logging, and future webhook notifications

---

## 4. Scalability Considerations

### Concurrency Handling

**Problem**: Multiple concurrent transactions for the same card/organization can cause race conditions:

- Double spending (both see balance=1000, both deduct 600 → negative balance)
- Limit violations (both see usage=400, both add 100 → exceeds 500 limit)

**Solution**: Pessimistic Locking with consistent lock ordering

```typescript
// Always lock in order: Card FIRST, then Organization
async processTransaction(dto) {
  return this.dataSource.transaction(async (manager) => {
    // 1. Lock card
    const card = await manager.findOne(Card, {
      where: { cardNumber: dto.cardNumber },
      lock: { mode: 'pessimistic_write' }
    });

    // 2. Lock organization
    const org = await manager.findOne(Organization, {
      where: { id: card.organizationId },
      lock: { mode: 'pessimistic_write' }
    });

    // 3. Process transaction...
  });
}
```

### Why Pessimistic Over Optimistic Locking

| Criteria    | Pessimistic         | Optimistic               |
| ----------- | ------------------- | ------------------------ |
| Correctness | Guaranteed          | Requires retries         |
| Contention  | Handled via queuing | Retry storms             |
| Complexity  | Simple              | Version management       |
| Performance | Short lock duration | Failed retries expensive |

**Decision**: Pessimistic locking because financial correctness is paramount and lock duration is minimal.

### Horizontal Scaling

```
                    ┌─────────────────┐
                    │  Load Balancer  │
                    └────────┬────────┘
           ┌─────────────────┼─────────────────┐
           ▼                 ▼                 ▼
    ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
    │  NestJS #1  │   │  NestJS #2  │   │  NestJS #3  │
    └──────┬──────┘   └──────┬──────┘   └──────┬──────┘
           │                 │                 │
           └─────────────────┼─────────────────┘
                             ▼
                    ┌─────────────────┐
                    │   PostgreSQL    │
                    │  (Primary-RO)   │
                    └─────────────────┘
```

- **Stateless API Servers**: Any instance can handle any request
- **Database Locking**: PostgreSQL handles concurrency at the database level
- **Redis Cluster**: Shared cache across all instances

---

## 5. Future Extensions

The architecture supports the following future enhancements:

### Additional Limit Types

- **Weekly limits**: Add `weekly_limit`, `weekly_usage`, `last_weekly_reset` to Card entity
- **Vehicle-based limits**: Create Vehicle entity linked to Card
- **Organizational aggregate limits**: Add `daily_aggregate_limit` to Organization

### Historical Tracking

- **Balance history**: Create `balance_history` table with triggers
- **Limit change audit**: Version tracking for limit modifications
- **Transaction audit trail**: Already stored in transactions table

### Performance Optimizations

- **Read replicas**: Route read queries to replica for reporting
- **Partitioned tables**: Partition transactions by date for efficient archival
- **Connection pooling**: PgBouncer for high connection scenarios

### Security Enhancements

- **Webhook authentication**: API key or signature verification
- **Rate limiting**: Per-card or per-organization throttling
- **Fraud detection**: Anomaly detection on transaction patterns

---

## Appendix: Rejection Codes

| Code                     | Description                                            |
| ------------------------ | ------------------------------------------------------ |
| `card_not_found`         | Card number does not exist in the system               |
| `card_inactive`          | Card has been deactivated                              |
| `insufficient_balance`   | Organization balance is less than transaction amount   |
| `daily_limit_exceeded`   | Transaction would exceed card's daily spending limit   |
| `monthly_limit_exceeded` | Transaction would exceed card's monthly spending limit |

---

**Document Version**: 1.0  
**Date**: February 2026  
**Author**: Technical Assessment Submission
