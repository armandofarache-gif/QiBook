import { AuditAction, AuditLogService } from './audit-log.service';

describe('AuditLogService', () => {
  it('appends immutable, timestamped records', () => {
    const service = new AuditLogService();
    const record = service.record({
      action: AuditAction.OtpRequested,
      metadata: { phone: '050****567' },
    });
    expect(record.id).toBeDefined();
    expect(record.timestamp).toBeDefined();
    expect(service.list()).toHaveLength(1);
    expect(service.list()[0].action).toBe(AuditAction.OtpRequested);
  });
});
