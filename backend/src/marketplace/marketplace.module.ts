import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from '../platform/audit/audit.module';
import { RegistryModule } from '../platform/registry/registry.module';
import { MarketplaceController } from './marketplace.controller';
import { MarketplaceService } from './marketplace.service';
import { InventoryModule } from '../inventory/inventory.module';

@Module({
  imports: [AuditModule, RegistryModule, InventoryModule, ThrottlerModule.forRoot([{ name: 'marketplace', ttl: 60_000, limit: 120 }])],
  controllers: [MarketplaceController],
  providers: [MarketplaceService],
  exports: [MarketplaceService],
})
export class MarketplaceModule {}