import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { Organization } from '../../modules/organizations/entities/organization.entity';
import { Card } from '../../modules/cards/entities/card.entity';
import { Transaction } from '../../modules/transactions/entities/transaction.entity';

config();

async function seedDatabase(dataSource: DataSource) {
  const orgRepo = dataSource.getRepository(Organization);
  const cardRepo = dataSource.getRepository(Card);

  console.log('Clearing existing data...');

  // Clear existing data (for dev/test only)
  // Use raw queries to avoid TypeORM empty criteria issue
  await dataSource.query('DELETE FROM transactions');
  await dataSource.query('DELETE FROM cards');
  await dataSource.query('DELETE FROM organizations');

  console.log('Creating organizations...');

  // Create Organizations
  const orgs = await orgRepo.save([
    {
      name: 'Acme Corporation',
      balance: 10000.0,
    },
    {
      name: 'TechStart Inc',
      balance: 5000.0,
    },
    {
      name: 'Budget Fleet Co',
      balance: 500.0, // Low balance for testing insufficient funds
    },
  ]);

  console.log('Creating cards...');

  // Create Cards
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);

  await cardRepo.save([
    // Acme Corporation cards
    {
      cardNumber: 'CARD-001',
      organizationId: orgs[0].id,
      dailyLimit: 500.0,
      monthlyLimit: 5000.0,
      dailyUsage: 0,
      monthlyUsage: 0,
      lastDailyReset: today,
      lastMonthlyReset: thisMonth,
      isActive: true,
    },
    {
      cardNumber: 'CARD-002',
      organizationId: orgs[0].id,
      dailyLimit: 200.0,
      monthlyLimit: 2000.0,
      dailyUsage: 150.0, // Already has some usage
      monthlyUsage: 1500.0,
      lastDailyReset: today,
      lastMonthlyReset: thisMonth,
      isActive: true,
    },
    {
      cardNumber: 'CARD-003',
      organizationId: orgs[0].id,
      dailyLimit: 100.0,
      monthlyLimit: 1000.0,
      dailyUsage: 0,
      monthlyUsage: 0,
      lastDailyReset: today,
      lastMonthlyReset: thisMonth,
      isActive: false, // Inactive card for testing
    },
    // TechStart Inc cards
    {
      cardNumber: 'CARD-004',
      organizationId: orgs[1].id,
      dailyLimit: 300.0,
      monthlyLimit: 3000.0,
      dailyUsage: 0,
      monthlyUsage: 0,
      lastDailyReset: today,
      lastMonthlyReset: thisMonth,
      isActive: true,
    },
    // Budget Fleet Co card (low balance org)
    {
      cardNumber: 'CARD-005',
      organizationId: orgs[2].id,
      dailyLimit: 1000.0, // High limit but org has low balance
      monthlyLimit: 10000.0,
      dailyUsage: 0,
      monthlyUsage: 0,
      lastDailyReset: today,
      lastMonthlyReset: thisMonth,
      isActive: true,
    },
    // Card with usage from yesterday (for reset testing)
    {
      cardNumber: 'CARD-006',
      organizationId: orgs[0].id,
      dailyLimit: 500.0,
      monthlyLimit: 5000.0,
      dailyUsage: 400.0,
      monthlyUsage: 2000.0,
      lastDailyReset: new Date(today.getTime() - 86400000), // Yesterday
      lastMonthlyReset: thisMonth,
      isActive: true,
    },
  ]);

  console.log('\n=== Seed data created successfully ===\n');
  console.log('Organizations:');
  orgs.forEach((o) => {
    console.log(`  - ${o.name} (ID: ${o.id}, Balance: ${o.balance})`);
  });
  console.log('\nCards:');
  console.log('  - CARD-001 → Acme Corp (Daily: 500, Monthly: 5000, Active)');
  console.log(
    '  - CARD-002 → Acme Corp (Daily: 200, Monthly: 2000, Has usage, Active)',
  );
  console.log('  - CARD-003 → Acme Corp (Daily: 100, Monthly: 1000, INACTIVE)');
  console.log('  - CARD-004 → TechStart (Daily: 300, Monthly: 3000, Active)');
  console.log(
    '  - CARD-005 → Budget Fleet (Daily: 1000, Monthly: 10000, Low balance org)',
  );
  console.log(
    '  - CARD-006 → Acme Corp (Daily: 500, Monthly: 5000, Needs daily reset)',
  );
}

// Run directly: npm run seed
async function main() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432'),
    username: process.env.DATABASE_USER || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'postgres',
    database: process.env.DATABASE_NAME || 'myfuel',
    entities: [Organization, Card, Transaction],
    synchronize: true,
  });

  try {
    await dataSource.initialize();
    console.log('Database connected.');
    await seedDatabase(dataSource);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  } finally {
    await dataSource.destroy();
  }
}

main();
