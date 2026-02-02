import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('/api/v1/organizations (GET)', () => {
    it('should return organizations list', () => {
      return request(app.getHttpServer())
        .get('/api/v1/organizations')
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
        });
    });
  });

  describe('/api/v1/cards (GET)', () => {
    it('should return cards list', () => {
      return request(app.getHttpServer())
        .get('/api/v1/cards')
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
        });
    });
  });

  describe('/api/v1/transactions/webhook (POST)', () => {
    it('should reject transaction with invalid card', () => {
      return request(app.getHttpServer())
        .post('/api/v1/transactions/webhook')
        .send({
          cardNumber: 'INVALID-CARD',
          amount: 50.0,
          transactionDate: new Date().toISOString(),
          stationId: 'STN-001',
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.success).toBe(false);
          expect(res.body.reason).toBe('card_not_found');
        });
    });

    it('should reject with validation error for missing fields', () => {
      return request(app.getHttpServer())
        .post('/api/v1/transactions/webhook')
        .send({
          cardNumber: 'CARD-001',
          // missing amount and transactionDate
        })
        .expect(400);
    });

    it('should reject with validation error for negative amount', () => {
      return request(app.getHttpServer())
        .post('/api/v1/transactions/webhook')
        .send({
          cardNumber: 'CARD-001',
          amount: -50.0,
          transactionDate: new Date().toISOString(),
        })
        .expect(400);
    });
  });
});
