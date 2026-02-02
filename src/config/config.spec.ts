import appConfig from './app.config';
import databaseConfig from './database.config';
import redisConfig from './redis.config';
import configs from './index';

describe('Configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('appConfig', () => {
    it('should return default values when env vars not set', () => {
      delete process.env.NODE_ENV;
      delete process.env.PORT;
      delete process.env.API_PREFIX;
      delete process.env.CACHE_TTL;
      delete process.env.LOG_LEVEL;

      const config = appConfig();

      expect(config.nodeEnv).toBe('development');
      expect(config.port).toBe(3000);
      expect(config.apiPrefix).toBe('api/v1');
      expect(config.cacheTtl).toBe(300);
      expect(config.logLevel).toBe('debug');
    });

    it('should use env values when set', () => {
      process.env.NODE_ENV = 'production';
      process.env.PORT = '8080';
      process.env.API_PREFIX = 'api/v2';
      process.env.CACHE_TTL = '600';
      process.env.LOG_LEVEL = 'error';

      const config = appConfig();

      expect(config.nodeEnv).toBe('production');
      expect(config.port).toBe(8080);
      expect(config.apiPrefix).toBe('api/v2');
      expect(config.cacheTtl).toBe(600);
      expect(config.logLevel).toBe('error');
    });
  });

  describe('databaseConfig', () => {
    it('should return default values when env vars not set', () => {
      delete process.env.DATABASE_HOST;
      delete process.env.DATABASE_PORT;
      delete process.env.DATABASE_USER;
      delete process.env.DATABASE_PASSWORD;
      delete process.env.DATABASE_NAME;
      delete process.env.NODE_ENV;

      const config = databaseConfig();

      expect(config.host).toBe('localhost');
      expect(config.port).toBe(5432);
      expect(config.username).toBe('postgres');
      expect(config.password).toBe('postgres');
      expect(config.database).toBe('myfuel');
      expect(config.synchronize).toBe(true);
      expect(config.logging).toBe(false);
    });

    it('should use env values when set', () => {
      process.env.DATABASE_HOST = 'db.example.com';
      process.env.DATABASE_PORT = '5433';
      process.env.DATABASE_USER = 'admin';
      process.env.DATABASE_PASSWORD = 'secret';
      process.env.DATABASE_NAME = 'testdb';
      process.env.NODE_ENV = 'development';

      const config = databaseConfig();

      expect(config.host).toBe('db.example.com');
      expect(config.port).toBe(5433);
      expect(config.username).toBe('admin');
      expect(config.password).toBe('secret');
      expect(config.database).toBe('testdb');
      expect(config.logging).toBe(true);
    });

    it('should disable synchronize in production', () => {
      process.env.NODE_ENV = 'production';

      const config = databaseConfig();

      expect(config.synchronize).toBe(false);
    });
  });

  describe('redisConfig', () => {
    it('should return default values when env vars not set', () => {
      delete process.env.REDIS_HOST;
      delete process.env.REDIS_PORT;
      delete process.env.REDIS_PASSWORD;
      delete process.env.REDIS_TTL;

      const config = redisConfig();

      expect(config.host).toBe('localhost');
      expect(config.port).toBe(6379);
      expect(config.password).toBeUndefined();
      expect(config.ttl).toBe(300);
    });

    it('should use env values when set', () => {
      process.env.REDIS_HOST = 'redis.example.com';
      process.env.REDIS_PORT = '6380';
      process.env.REDIS_PASSWORD = 'redispass';
      process.env.REDIS_TTL = '600';

      const config = redisConfig();

      expect(config.host).toBe('redis.example.com');
      expect(config.port).toBe(6380);
      expect(config.password).toBe('redispass');
      expect(config.ttl).toBe(600);
    });
  });

  describe('configs array', () => {
    it('should export all config factories', () => {
      expect(configs).toHaveLength(3);
      expect(configs).toContain(appConfig);
      expect(configs).toContain(databaseConfig);
      expect(configs).toContain(redisConfig);
    });
  });
});
