import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { ContactChangeService } from './contact-change.service';

import { PrismaModule } from '../prisma/prisma.module';
import { AuditModule } from '../platform/audit/audit.module';
import { RegistryModule } from '../platform/registry/registry.module';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    AuditModule,
    RegistryModule,
  ],
  controllers: [UsersController],
  providers: [UsersService, ContactChangeService],
  exports: [UsersService],
})
export class UsersModule {}