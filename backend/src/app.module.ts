import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { CategoriesModule } from './categories/categories.module';
import { MenuItemsModule } from './menu-items/menu-items.module';
import { CustomersModule } from './customers/customers.module';
import { OrdersModule } from './orders/orders.module';
import { ReportsModule } from './reports/reports.module';
import { HealthModule } from './health/health.module';
import { AiModule } from './ai/ai.module';
import { VoiceModule } from './voice/voice.module';
import { MCPModule } from './mcp/mcp.module';

import { AppController } from './app.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    CategoriesModule,
    MenuItemsModule,
    CustomersModule,
    OrdersModule,
    ReportsModule,
    HealthModule,
    AiModule,
    VoiceModule,
    MCPModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
