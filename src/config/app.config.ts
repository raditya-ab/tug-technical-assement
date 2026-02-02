import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  apiPrefix: process.env.API_PREFIX || 'api/v1',
  cacheTtl: parseInt(process.env.CACHE_TTL || '300', 10),
  logLevel: process.env.LOG_LEVEL || 'debug',
}));
