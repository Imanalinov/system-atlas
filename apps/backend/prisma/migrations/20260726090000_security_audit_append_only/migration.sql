-- Запрещает изменение и удаление security audit events на уровне PostgreSQL.
CREATE FUNCTION "core"."prevent_security_audit_event_mutation"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'SecurityAuditEvent is append-only'
    USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER "SecurityAuditEvent_append_only"
BEFORE UPDATE OR DELETE ON "core"."SecurityAuditEvent"
FOR EACH ROW
EXECUTE FUNCTION "core"."prevent_security_audit_event_mutation"();
