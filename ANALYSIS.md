# MyFuel Fleet Management System - Development Context

> **This file serves as the primary development context and source of truth.**
> Always refer to this document for business requirements, technical decisions, and implementation details.

## Project Overview

Build a **transaction processing service** for Fast-Logic's MyFuel fleet management platform. The core functionality processes fuel transactions from petrol stations via webhook, validates against organization balance and card spending limits, and returns approval/rejection responses.

---

## Business Domain

### Entities

- **Organization**: Has a prepaid balance account, owns multiple cards
- **Card**: Belongs to one organization, has daily/monthly spending limits and usage counters
- **Transaction**: Fuel purchase record with card number, amount, datetime, station info

### Core Flow

1. Petrol station sends transaction via webhook
2. System identifies card → organization
3. Validate: org balance >= amount AND card daily usage + amount <= daily limit AND card monthly usage + amount <= monthly limit
4. If valid: deduct balance, update card usage, approve
5. If invalid: reject with specific reason

### Reset Logic

- Daily usage resets at start of each day (UTC)
- Monthly usage resets at start of each month (UTC)

---

## Part 1: System Design

### Transaction Processing Flow Diagram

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

### Entity-Relationship Diagram (ERD)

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

---

## Database Schema

### Organizations Table

```sql
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    balance DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Cards Table

```sql
CREATE TABLE cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    card_number VARCHAR(20) UNIQUE NOT NULL,
    organization_id UUID NOT NULL REFERENCES organizations(id),
    daily_limit DECIMAL(15,2) NOT NULL,
    monthly_limit DECIMAL(15,2) NOT NULL,
    daily_usage DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    monthly_usage DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    last_daily_reset DATE,
    last_monthly_reset DATE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Transactions Table

```sql
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    card_id UUID NOT NULL REFERENCES cards(id),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    amount DECIMAL(15,2) NOT NULL,
    station_id VARCHAR(100),
    station_name VARCHAR(255),
    status VARCHAR(20) NOT NULL, -- 'approved', 'rejected'
    rejection_reason VARCHAR(100), -- 'insufficient_balance', 'daily_limit_exceeded', 'monthly_limit_exceeded', 'card_inactive', 'card_not_found'
    transaction_date TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Indexes

```sql
CREATE INDEX idx_cards_card_number ON cards(card_number);
CREATE INDEX idx_cards_organization_id ON cards(organization_id);
CREATE INDEX idx_transactions_card_id ON transactions(card_id);
CREATE INDEX idx_transactions_organization_id ON transactions(organization_id);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_date ON transactions(transaction_date);
```

---

## API Endpoints

### Core Endpoint (Webhook)

```
POST /api/v1/transactions/webhook
```

**Request:**

```json
{
  "cardNumber": "CARD-001",
  "amount": 50.0,
  "transactionDate": "2025-02-02T10:30:00Z",
  "stationId": "STN-123",
  "stationName": "Shell Downtown"
}
```

**Success Response (200):**

```json
{
  "success": true,
  "transactionId": "uuid",
  "status": "approved",
  "remainingBalance": 950.0,
  "cardDailyRemaining": 150.0,
  "cardMonthlyRemaining": 450.0
}
```

**Rejection Response (200):**

```json
{
  "success": false,
  "transactionId": "uuid",
  "status": "rejected",
  "reason": "daily_limit_exceeded",
  "message": "Transaction would exceed card's daily spending limit"
}
```

### Supporting Endpoints

| Method | Endpoint                          | Description              |
| ------ | --------------------------------- | ------------------------ |
| GET    | /api/v1/organizations             | List organizations       |
| POST   | /api/v1/organizations             | Create organization      |
| GET    | /api/v1/organizations/:id         | Get organization details |
| PATCH  | /api/v1/organizations/:id/balance | Add balance (top-up)     |
| GET    | /api/v1/cards                     | List cards               |
| POST   | /api/v1/cards                     | Create card              |
| GET    | /api/v1/cards/:cardNumber         | Get card by number       |
| GET    | /api/v1/transactions              | List transactions        |

---

## Concurrency Handling

### Problem

Multiple transactions hitting the same card/organization simultaneously can cause:

- Double spending (two transactions both see balance=1000, both deduct 600 → -200)
- Limit violations (two transactions both see usage=400, both add 100 → 600 exceeds 500 limit)

### Solution: Pessimistic Locking

Use PostgreSQL's `SELECT FOR UPDATE` within database transactions.

**Lock Order (CRITICAL - Prevents Deadlocks):**
Always acquire locks in consistent order: **Card first, then Organization**

```typescript
async processTransaction(dto: ProcessTransactionDto) {
  return this.dataSource.transaction(async (manager) => {
    // 1. Lock card FIRST
    const card = await manager.findOne(Card, {
      where: { cardNumber: dto.cardNumber },
      lock: { mode: 'pessimistic_write' },
    });

    // 2. Lock organization SECOND
    const org = await manager.findOne(Organization, {
      where: { id: card.organizationId },
      lock: { mode: 'pessimistic_write' },
    });

    // 3. Reset usage if new day/month
    // 4. Validate balance and limits
    // 5. Update balances and usage
    // 6. Create transaction record
    // 7. Commit (locks released)
  });
}
```

### Why Pessimistic Over Optimistic

- Correctness is critical - cannot allow overdrafts
- Retries are expensive - failed optimistic lock means re-validating
- Contention is expected - fleet cards at busy stations have bursts
- Short lock duration - transaction is fast

---

## Rejection Reasons

| Code                     | Description                          |
| ------------------------ | ------------------------------------ |
| `card_not_found`         | Card number does not exist           |
| `card_inactive`          | Card has been deactivated            |
| `insufficient_balance`   | Organization balance is insufficient |
| `daily_limit_exceeded`   | Would exceed card's daily limit      |
| `monthly_limit_exceeded` | Would exceed card's monthly limit    |

---

## Seed Data

| Card Number | Organization | Org Balance | Daily Limit | Monthly Limit | Active | Notes              |
| ----------- | ------------ | ----------- | ----------- | ------------- | ------ | ------------------ |
| CARD-001    | Acme Corp    | 10,000      | 500         | 5,000         | Yes    | Clean slate        |
| CARD-002    | Acme Corp    | 10,000      | 200         | 2,000         | Yes    | Has existing usage |
| CARD-003    | Acme Corp    | 10,000      | 100         | 1,000         | No     | Inactive card      |
| CARD-004    | TechStart    | 5,000       | 300         | 3,000         | Yes    | Different org      |
| CARD-005    | Budget Fleet | 500         | 1,000       | 10,000        | Yes    | Low balance org    |

---

## Technical Stack

- **Framework**: NestJS 10
- **Language**: TypeScript 5
- **Database**: PostgreSQL 15
- **ORM**: TypeORM
- **Cache**: Redis 7
- **Documentation**: Swagger/OpenAPI
- **Testing**: Jest
- **CI/CD**: GitHub Actions
- **Containerization**: Docker & Docker Compose

---

## Docker Setup

### Container Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Docker Compose Network                    │
├───────────────┬───────────────────┬─────────────────────────┤
│  myfuel-app   │  myfuel-postgres  │      myfuel-redis       │
│  (port 3000)  │    (port 5432)    │      (port 6379)        │
│               │                   │                         │
│  NestJS App   │   PostgreSQL 15   │       Redis 7           │
│  Node 20      │      Alpine       │       Alpine            │
└───────────────┴───────────────────┴─────────────────────────┘
```

### Multi-Stage Dockerfile

```dockerfile
# Development - with source mounting for hot reload
FROM node:20-alpine AS development
# ... npm ci, copy source, expose 3000

# Build - compile TypeScript
FROM node:20-alpine AS build
# ... npm ci, npm run build

# Production - minimal image with compiled output
FROM node:20-alpine AS production
# ... npm ci --only=production, copy dist/
```

### Development Configuration

**docker-compose.yml** features:

- Volume mount `.:/app` for hot-reload (local changes reflect in container)
- Anonymous volume `/app/node_modules` to preserve container dependencies
- Health checks on postgres and redis before starting app
- Environment variables for database/redis connection using service names

### Commands

```bash
# Development (with hot-reload)
docker-compose up -d

# View logs
docker-compose logs -f app

# Execute commands in container
docker-compose exec app npm run seed

# Production
docker-compose -f docker-compose.prod.yml up -d

# Stop all
docker-compose down

# Rebuild after Dockerfile changes
docker-compose build --no-cache
```

---

## Design Decisions

1. **Atomic Transactions**: All balance and limit updates occur within database transactions with row-level locking to prevent race conditions.

2. **Soft Rejection**: Rejected transactions return HTTP 200 with `success: false`. Only validation errors return 4xx.

3. **UTC Timestamps**: All dates are stored and processed in UTC.

4. **Event-Driven**: Use NestJS EventEmitter for async side effects (cache invalidation, logging, future webhooks).

5. **No Authentication**: Webhook endpoint is open for this assessment.
