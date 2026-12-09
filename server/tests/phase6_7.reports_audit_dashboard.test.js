import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_phase_6_7_testing_12345';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: User } = await import('../src/models/User.js');
const { default: Student } = await import('../src/models/Student.js');
const { default: FeeRecord } = await import('../src/models/FeeRecord.js');
const { default: Payment } = await import('../src/models/Payment.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { ROLES } = await import('../src/utils/constants.js');

let replSet;
let adminAgent;
let viewerAgent;

describe('Phase 6 & 7: Reports, Audit Logs & Dashboard Analytics', () => {
  before(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDB(replSet.getUri());
  });

  after(async () => {
    await disconnectDB();
    if (replSet) await replSet.stop();
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await Student.deleteMany({});
    await FeeRecord.deleteMany({});
    await Payment.deleteMany({});
    await AuditLog.collection.deleteMany({});

    const adminHash = await User.hashPassword('AdminPass123!');
    const viewerHash = await User.hashPassword('ViewerPass123!');
    await User.create([
      { name: 'Admin', email: 'admin@test.local', passwordHash: adminHash, role: ROLES.ADMIN },
      { name: 'Viewer', email: 'viewer@test.local', passwordHash: viewerHash, role: ROLES.VIEWER },
    ]);

    adminAgent = request.agent(app);
    await adminAgent.post('/api/auth/login').send({
      email: 'admin@test.local',
      password: 'AdminPass123!',
    });

    viewerAgent = request.agent(app);
    await viewerAgent.post('/api/auth/login').send({
      email: 'viewer@test.local',
      password: 'ViewerPass123!',
    });
  });

  it('aggregates live dashboard metrics, reports, exports, and audit logs', async () => {
    const s1 = await adminAgent.post('/api/students').send({
      rollNumber: '23IT001',
      name: 'Rahul Kumar',
      year: 3,
      branch: 'IT',
    });
    const s2 = await adminAgent.post('/api/students').send({
      rollNumber: '23CS002',
      name: 'Kiran Kumar',
      year: 2,
      branch: 'CSE',
    });

    const now = new Date();
    const curMonth = now.getMonth() + 1;
    const curYear = now.getFullYear();

    await adminAgent.post('/api/fees/generate').send({
      feeMonth: curMonth,
      feeYear: curYear,
      dueDate: new Date(curYear, curMonth - 1, 28).toISOString(),
      feeAmount: 4500,
    });

    const feesRes = await adminAgent.get('/api/fees');
    const fee1 = feesRes.body.data.fees.find((f) => f.student._id === s1.body.data.student._id);
    const fee2 = feesRes.body.data.fees.find((f) => f.student._id === s2.body.data.student._id);

    // Full payment on s1, partial on s2
    await adminAgent.post('/api/payments').send({
      feeRecordId: fee1._id,
      amount: 4500,
      paymentMethod: 'UPI',
    });
    await adminAgent.post('/api/payments').send({
      feeRecordId: fee2._id,
      amount: 2000,
      paymentMethod: 'Cash',
    });

    // Dashboard (viewer can access)
    const dashRes = await viewerAgent.get('/api/reports/dashboard');
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.data.cards.totalActiveStudents, 2);
    assert.equal(dashRes.body.data.cards.totalCollectionThisMonth, 6500);
    assert.equal(dashRes.body.data.cards.totalOutstandingAmount, 2500);
    assert.equal(dashRes.body.data.cards.paidStudentsThisMonth, 1);
    assert.equal(dashRes.body.data.cards.partiallyPaidStudents, 1);

    // Reports
    const dailyRes = await viewerAgent.get('/api/reports/daily');
    assert.equal(dailyRes.status, 200);
    assert.equal(dailyRes.body.data.summary.totalAmount, 6500);

    const monthlyRes = await viewerAgent.get('/api/reports/monthly');
    assert.equal(monthlyRes.status, 200);
    assert.equal(monthlyRes.body.data.rows[0].totalCollected, 6500);

    const methodRes = await viewerAgent.get('/api/reports/payment-methods');
    assert.equal(methodRes.status, 200);
    assert.equal(methodRes.body.data.rows.length, 2);

    const studentStmtRes = await viewerAgent.get(
      `/api/reports/student/${s2.body.data.student._id}`
    );
    assert.equal(studentStmtRes.status, 200);
    assert.equal(studentStmtRes.body.data.summary.totalOutstanding, 2500);

    // Audit logs: admin allowed, viewer blocked
    const viewerAudit = await viewerAgent.get('/api/audit-logs');
    assert.equal(viewerAudit.status, 403);

    const adminAudit = await adminAgent.get('/api/audit-logs');
    assert.equal(adminAudit.status, 200);
    assert.ok(adminAudit.body.data.logs.length >= 6);

    // Exports
    const payExport = await adminAgent.get('/api/export/payments');
    assert.equal(payExport.status, 200);
    const duesExport = await adminAgent.get('/api/export/dues');
    assert.equal(duesExport.status, 200);
    const monthlyExport = await adminAgent.get('/api/export/monthly-collection');
    assert.equal(monthlyExport.status, 200);
  });
});
