// Проверяет наличие DB-level append-only защиты audit-таблицы.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('security audit append-only migration', () => {
  it('blocks both update and delete before each affected row', () => {
    const migration = readFileSync(
      resolve(
        __dirname,
        '../../../prisma/migrations/20260726090000_security_audit_append_only/migration.sql',
      ),
      'utf8',
    );

    expect(migration).toContain(
      'BEFORE UPDATE OR DELETE ON "core"."SecurityAuditEvent"',
    );
    expect(migration).toContain(
      "RAISE EXCEPTION 'SecurityAuditEvent is append-only'",
    );
  });
});
