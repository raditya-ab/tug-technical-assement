import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { CustomLoggerService } from './common/logger/custom-logger.service';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  // Get services
  const configService = app.get(ConfigService);
  const logger = app.get(CustomLoggerService);
  logger.setContext('Bootstrap');

  // Use custom logger for NestJS
  app.useLogger(logger);

  // Global prefix
  const apiPrefix = configService.get('app.apiPrefix');
  app.setGlobalPrefix(apiPrefix);

  // Global pipes
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Global filters
  app.useGlobalFilters(new HttpExceptionFilter(logger));

  // Global interceptors
  app.useGlobalInterceptors(new LoggingInterceptor(logger));

  // Swagger setup
  const swaggerConfig = new DocumentBuilder()
    .setTitle('MyFuel Transaction Service')
    .setDescription('Fleet management transaction processing API')
    .setVersion('1.0')
    .addTag('transactions')
    .addTag('organizations')
    .addTag('cards')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(`${apiPrefix}/docs`, app, document);

  // Start server
  const port = configService.get('app.port');
  await app.listen(port);

  logger.log(`Application running on port ${port}`);
  logger.log(
    `Swagger docs available at http://localhost:${port}/${apiPrefix}/docs`,
  );
  logger.log(`Environment: ${configService.get('app.nodeEnv')}`);
}

bootstrap();
