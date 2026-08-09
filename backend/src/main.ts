import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  // Global prefix
  app.setGlobalPrefix('api');

  // CORS - Flexible for production deployment
  app.enableCors({
    origin: true,
    credentials: true,
  });

  // Validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Global filters and interceptors
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());

  // Swagger documentation
  const swaggerConfig = new DocumentBuilder()
    .setTitle('AI Restaurant Management System API')
    .setDescription(
      'Complete REST API backend for restaurant management with AI voice ordering. ' +
        'Includes Auth, Menu, Categories, Customers, Orders, Reports, Health, and AI Voice agent.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('Health', 'System health and database status')
    .addTag('Auth', 'Authentication and profile management')
    .addTag('Categories', 'Menu categories management')
    .addTag('Menu', 'Menu items management and search')
    .addTag('Customers', 'Customer records and history')
    .addTag('Orders', 'Order processing and calculation engine')
    .addTag('Reports', 'Restaurant analytics and sales reports')
    .addTag('Voice', 'AI voice agent endpoints')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  // Start server
  const port = configService.get<number>('port') || 3000;
  await app.listen(port);

  logger.log(`🚀 Restaurant backend running on http://localhost:${port}/api`);
  logger.log(`📚 Swagger docs available at http://localhost:${port}/api/docs`);
}

bootstrap().catch((err) => {
  console.error('Fatal error during bootstrap:', err);
  process.exit(1);
});
