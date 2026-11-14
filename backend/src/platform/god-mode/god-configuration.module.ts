import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { RegistryModule } from '../registry/registry.module';
import { GodConfigurationService } from './god-configuration.service';

@Module({
  imports: [PrismaModule, AuditModule, RegistryModule],
  providers: [GodConfigurationService],
  exports: [GodConfigurationService],
})
export class GodConfigurationModule {}
