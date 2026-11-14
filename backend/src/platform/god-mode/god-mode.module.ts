import { Module } from '@nestjs/common';
import { AiModule } from '../../ai/ai.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { RegistryModule } from '../registry/registry.module';
import { GodModeController } from './god-mode.controller';
import { GodModeService } from './god-mode.service';
import { GodConfigurationModule } from './god-configuration.module';
import { GodDatabaseCredentialService } from './god-database-credential.service';

@Module({
  imports: [PrismaModule, AuditModule, RegistryModule, AiModule, GodConfigurationModule],
  controllers: [GodModeController],
  providers: [GodModeService, GodDatabaseCredentialService],
  exports: [GodModeService, GodConfigurationModule],
})
export class GodModeModule {}
