// Экспортирует общий append-only security audit сервис feature-модулям.

import { Global, Module } from '@nestjs/common';
import { SecurityAuditRepository } from './security-audit.repository';
import { SecurityAuditService } from './security-audit.service';

@Global()
@Module({
  providers: [SecurityAuditRepository, SecurityAuditService],
  exports: [SecurityAuditService],
})
export class SecurityAuditModule {}
