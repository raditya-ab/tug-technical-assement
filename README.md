# MyFuel Transaction Service

A NestJS-based fleet management transaction processing service for Fast-Logic's MyFuel platform. This service handles fuel transaction webhooks from petrol stations, validates transactions against organization balances and card spending limits, and maintains accurate transaction records.

## Features

- **Transaction Processing**: Webhook endpoint for processing fuel transactions from petrol stations
- **Balance Management**: Tracks organization prepaid balances with real-time deductions
- **Spending Limits**: Enforces daily and monthly card spending limits with automatic resets
- **Redis Caching**: Improves performance with cached card and organization lookups
- **Event-Driven Architecture**: Uses NestJS EventEmitter for decoupled side effects
- **API Documentation**: Swagger/OpenAPI documentation
- **Comprehensive Validation**: Input validation using class-validator

## Tech Stack

- **Framework**: NestJS 10
- **Language**: TypeScript 5
- **Database**: PostgreSQL 15
- **ORM**: TypeORM
- **Cache**: Redis 7
- **Documentation**: Swagger/OpenAPI
- **Testing**: Jest

## Prerequisites

- Node.js 20+
- Docker & Docker Compose
- npm or yarn

## Quick Start

### Option 1: Docker (Recommended)

Run the entire application stack with Docker:

```bash
# Clone and enter directory
git clone <repository-url>
cd myfuel-transaction-service

# Copy environment file
cp .env.example .env

# Start all services (app + postgres + redis)
docker-compose up -d

# Seed test data
docker-compose exec app npm run seed

# View logs
docker-compose logs -f app
```

The API will be available at `http://localhost:3000`

**Development with Hot Reload:**
The Docker setup mounts your local source code into the container. Any changes to your local files will automatically trigger a rebuild inside the container.

### Option 2: Local Development

For local development without containerizing the app:

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Start only infrastructure services (postgres + redis)
docker-compose up -d postgres redis

# Run database migrations (auto-runs on app start)
npm run migration:run

# Seed test data
npm run seed

# Start the application with hot reload
npm run start:dev
```

The API will be available at `http://localhost:3000`

## API Documentation

Once the application is running, access the Swagger documentation at:

```
http://localhost:3000/api/v1/docs
```

## API Endpoints

### Core Endpoint

#### Process Transaction (Webhook)

```
POST /api/v1/transactions/webhook
```

**Request Body:**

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

| Method | Endpoint                            | Description                 |
| ------ | ----------------------------------- | --------------------------- |
| GET    | `/api/v1/organizations`             | List all organizations      |
| POST   | `/api/v1/organizations`             | Create organization         |
| GET    | `/api/v1/organizations/:id`         | Get organization by ID      |
| PATCH  | `/api/v1/organizations/:id/balance` | Top up organization balance |
| GET    | `/api/v1/cards`                     | List all cards              |
| POST   | `/api/v1/cards`                     | Create card                 |
| GET    | `/api/v1/cards/:cardNumber`         | Get card by number          |
| GET    | `/api/v1/transactions`              | List transactions           |

## Testing

```bash
# Run unit tests
npm run test

# Run unit tests with coverage
npm run test:cov

# Run e2e tests
npm run test:e2e

# Run tests in watch mode
npm run test:watch
```

## Project Structure

```
├── docker-compose.yml         # Development Docker setup (with hot reload)
├── docker-compose.prod.yml    # Production Docker setup
├── Dockerfile                 # Multi-stage Docker build
├── .dockerignore              # Docker build exclusions
├── src/
│   ├── app.module.ts          # Root module
│   ├── main.ts                # Application entry point
│   ├── config/
│   │   ├── index.ts           # Config barrel export
│   │   ├── app.config.ts      # Application config
│   │   ├── database.config.ts # Database config
│   │   ├── redis.config.ts    # Redis config
│   │   └── typeorm.config.ts  # TypeORM CLI configuration
│   ├── common/
│   │   ├── filters/           # Exception filters
│   │   ├── interceptors/      # Response interceptors
│   │   ├── middleware/        # Request middleware
│   │   ├── logger/            # Custom logger
│   │   └── dto/               # Shared DTOs
│   ├── modules/
│   │   ├── organizations/     # Organization module
│   │   ├── cards/             # Card module
│   │   └── transactions/      # Transaction module
│   └── database/
│       ├── migrations/        # Database migrations
│       └── seeds/             # Seed data
└── test/                      # E2E tests
```

## Environment Variables

| Variable            | Description          | Default     |
| ------------------- | -------------------- | ----------- |
| `DATABASE_HOST`     | PostgreSQL host      | localhost   |
| `DATABASE_PORT`     | PostgreSQL port      | 5432        |
| `DATABASE_NAME`     | Database name        | myfuel      |
| `DATABASE_USER`     | Database user        | postgres    |
| `DATABASE_PASSWORD` | Database password    | postgres    |
| `REDIS_HOST`        | Redis host           | localhost   |
| `REDIS_PORT`        | Redis port           | 6379        |
| `PORT`              | Application port     | 3000        |
| `NODE_ENV`          | Environment          | development |
| `CACHE_TTL`         | Cache TTL in seconds | 300         |
| `LOG_LEVEL`         | Log level            | debug       |

## Business Logic

### Transaction Validation Order

1. Card exists and is active
2. Organization exists and is active
3. Organization has sufficient balance
4. Card's daily limit allows the transaction
5. Card's monthly limit allows the transaction

### Spending Limit Reset

- **Daily limits**: Reset at the start of each new day (UTC)
- **Monthly limits**: Reset at the start of each new month (UTC)

### Rejection Reasons

| Code                     | Description                          |
| ------------------------ | ------------------------------------ |
| `card_not_found`         | Card number does not exist           |
| `card_inactive`          | Card has been deactivated            |
| `insufficient_balance`   | Organization balance is insufficient |
| `daily_limit_exceeded`   | Would exceed card's daily limit      |
| `monthly_limit_exceeded` | Would exceed card's monthly limit    |

## Seed Data

Running `npm run seed` creates the following test data:

**Organizations:**

- Acme Corp (Balance: 10,000.00)
- TechStart Inc (Balance: 5,000.00)
- Budget Fleet Co (Balance: 500.00)

**Cards:**

- CARD-001 → Acme Corp (Daily: 500, Monthly: 5000)
- CARD-002 → Acme Corp (Daily: 200, Monthly: 2000)
- CARD-003 → Acme Corp (Inactive)
- CARD-004 → TechStart Inc (Daily: 300, Monthly: 3000)
- CARD-005 → Budget Fleet Co (Daily: 1000, Monthly: 10000)

## Docker Architecture

The project uses a multi-stage Dockerfile with three targets:

| Stage         | Purpose                  | Use Case                                       |
| ------------- | ------------------------ | ---------------------------------------------- |
| `development` | Hot-reload development   | `docker-compose up`                            |
| `build`       | Compile TypeScript       | Intermediate stage                             |
| `production`  | Minimal production image | `docker-compose -f docker-compose.prod.yml up` |

**Container Services:**

| Container         | Image                | Port | Purpose            |
| ----------------- | -------------------- | ---- | ------------------ |
| `myfuel-app`      | Node 20 Alpine       | 3000 | NestJS application |
| `myfuel-postgres` | PostgreSQL 15 Alpine | 5432 | Primary database   |
| `myfuel-redis`    | Redis 7 Alpine       | 6379 | Cache layer        |

**Volume Mounts (Development):**

- `.:/app` - Source code for hot reload
- `/app/node_modules` - Anonymous volume to preserve container's node_modules

## Design Decisions

1. **Atomic Transactions**: All balance and limit updates occur within database transactions with row-level locking to prevent race conditions.

2. **Soft Rejection**: Rejected transactions return HTTP 200 with `success: false`. Only validation errors return 4xx.

3. **UTC Timestamps**: All dates are stored and processed in UTC.

4. **Containerized Development**: Docker Compose provides consistent development environment with hot-reload support via volume mounts.

5. **No Authentication**: Webhook endpoint is open for this assessment.

## License

MIT
