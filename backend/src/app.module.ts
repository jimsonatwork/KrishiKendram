import {
  MiddlewareConsumer,
  Module,
  NestModule,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { GodModeModule } from './platform/god-mode/god-mode.module';

import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { UsersModule } from './users/users.module';
import { CoreModule } from './core/core.module';

import { PlatformModule } from './platform/platform.module';

import { RequestIdMiddleware } from './common/middleware/request-id/request-id.middleware';
import { AuthModule } from './auth/auth.module';


import { FarmsModule } from './farms/farms.module';
import { IntakeModule } from './intake/intake.module';
import { CropsModule } from './crops/crops.module';
import { LivestockModule } from './livestock/livestock.module';
import { MarketplaceModule } from './marketplace/marketplace.module';
import { InventoryModule } from './inventory/inventory.module';
import { FinanceModule } from './finance/finance.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ReportsModule } from './reports/reports.module';
import { AiModule } from './ai/ai.module';
import { OrganizationsModule } from './organizations/organizations.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    CoreModule,
    PrismaModule,
    HealthModule,
    UsersModule,
    AuthModule,
    OrganizationsModule,
	    FarmsModule,
		PlatformModule,
		IntakeModule,
    CropsModule,
    LivestockModule,
    MarketplaceModule,
    InventoryModule,
    FinanceModule,
    NotificationsModule,
    ReportsModule,
    AiModule,
    GodModeModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('{*path}');
  }
}
