import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_phase_4_testing_12345';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: User } = await import('../src/models/User.js');
const { default: Student } = await import('../src/models/Student.js');
const { default: FeeRecord } = await import('../src/models/FeeRecord.js');
const { default: Payment } = await import('../src/models/Payment.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { recordPaymentTransaction } = await import('../src/services/payment.service.js');
const { ROLES } = await import('../src/utils/constants.js');

let replSet;
let adminAgent;
let viewerAgent;
let adminUser;

describe('Phase 4: Payments, Partial Payments, Reversals & Concurrency', () => {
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
    [adminUser] = await User.create([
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

  it('supports multiple partial payments to full settlement and rejects overpayment', async () => {
    const student = await Student.create({
      rollNumber: '23IT001',
      name: 'Rahul Kumar',
      year: 3,
      branch: 'IT',
    });
    const fee = await FeeRecord.create({
      studentId: student._id,
      academicYear: '2026-27',
      feeMonth: 12,
      feeYear: 2026,
      totalFeeAmount: 4500,
      paidAmount: 0,
      outstandingAmount: 4500,
      dueDate: new Date('2026-12-28'),
      status: 'Pending',
    });

    const p1 = await adminAgent.post('/api/payments').send({
      feeRecordId: fee._id,
      amount: 2000,
      paymentMethod: 'Cash',
      idempotencyKey: 'idem-key-partial-1',
    });
    assert.equal(p1.status, 201);
    assert.equal(p1.body.data.feeRecord.outstandingAmount, 2500);
    assert.equal(p1.body.data.feeRecord.status, 'Partially Paid');

    // Duplicate idempotency key rejected
    const p1Dup = await adminAgent.post('/api/payments').send({
      feeRecordId: fee._id,
      amount: 2000,
      paymentMethod: 'Cash',
      idempotencyKey: 'idem-key-partial-1',
    });
    assert.equal(p1Dup.status, 409);

    // Viewer cannot create payment
    const viewerPay = await viewerAgent.post('/api/payments').send({
      feeRecordId: fee._id,
      amount: 500,
      paymentMethod: 'UPI',
    });
    assert.equal(viewerPay.status, 403);

    // Payment > outstanding rejected
    const overpay = await adminAgent.post('/api/payments').send({
      feeRecordId: fee._id,
      amount: 3000,
      paymentMethod: 'UPI',
    });
    assert.equal(overpay.status, 400);

    const p2 = await adminAgent.post('/api/payments').send({
      feeRecordId: fee._id,
      amount: 1500,
      paymentMethod: 'UPI',
      transactionReference: 'UTR12345',
    });
    assert.equal(p2.status, 201);
    assert.equal(p2.body.data.feeRecord.outstandingAmount, 1000);

    const p3 = await adminAgent.post('/api/payments').send({
      feeRecordId: fee._id,
      amount: 1000,
      paymentMethod: 'Bank Transfer',
    });
    assert.equal(p3.status, 201);
    assert.equal(p3.body.data.feeRecord.outstandingAmount, 0);
    assert.equal(p3.body.data.feeRecord.status, 'Paid');
  });

  it('reverses a payment atomically, preserves original record, and recalculates balance', async () => {
    const student = await Student.create({
      rollNumber: '23CS002',
      name: 'Kiran Kumar',
      year: 2,
      branch: 'CSE',
    });
    const fee = await FeeRecord.create({
      studentId: student._id,
      academicYear: '2026-27',
      feeMonth: 12,
      feeYear: 2026,
      totalFeeAmount: 4500,
      paidAmount: 0,
      outstandingAmount: 4500,
      dueDate: new Date('2026-12-28'),
      status: 'Pending',
    });

    const p1 = await adminAgent.post('/api/payments').send({
      feeRecordId: fee._id,
      amount: 4500,
      paymentMethod: 'UPI',
    });
    assert.equal(p1.status, 201);
    const paymentId = p1.body.data.payment._id;

    const revRes = await adminAgent.post(`/api/payments/${paymentId}/reverse`).send({
      reason: 'Wrong student selected during UPI entry',
    });
    assert.equal(revRes.status, 201);
    assert.equal(revRes.body.data.feeRecord.paidAmount, 0);
    assert.equal(revRes.body.data.feeRecord.outstandingAmount, 4500);
    assert.equal(revRes.body.data.feeRecord.status, 'Pending');

    // Original payment preserved with status Reversed and linked reversal
    const original = await Payment.findById(paymentId);
    assert.equal(original.status, 'Reversed');
    assert.equal(original.amount, 4500);
    assert.ok(original.reversalPaymentId);

    // Double reversal rejected
    const revAgain = await adminAgent.post(`/api/payments/${paymentId}/reverse`).send({
      reason: 'Retry reversal',
    });
    assert.equal(revAgain.status, 409);

    const revLogs = await AuditLog.find({ action: 'PAYMENT_REVERSE' });
    assert.equal(revLogs.length, 1);
  });

  it('handles concurrent payment submissions safely without overpaying', async () => {
    const student = await Student.create({
      rollNumber: '24EC003',
      name: 'Suresh',
      year: 1,
      branch: 'ECE',
    });
    const fee = await FeeRecord.create({
      studentId: student._id,
      academicYear: '2026-27',
      feeMonth: 12,
      feeYear: 2026,
      totalFeeAmount: 4500,
      paidAmount: 0,
      outstandingAmount: 4500,
      dueDate: new Date('2026-12-28'),
      status: 'Pending',
    });

    const results = await Promise.allSettled([
      adminAgent.post('/api/payments').send({
        feeRecordId: fee._id,
        amount: 3000,
        paymentMethod: 'Cash',
      }),
      adminAgent.post('/api/payments').send({
        feeRecordId: fee._id,
        amount: 3000,
        paymentMethod: 'UPI',
      }),
    ]);

    const statuses = results.map((r) => r.value?.status).sort();
    assert.deepEqual(statuses, [201, 400]);

    const freshFee = await FeeRecord.findById(fee._id);
    assert.equal(freshFee.paidAmount, 3000);
    assert.equal(freshFee.outstandingAmount, 1500);
  });

  it('rolls back payment if audit log creation fails', async () => {
    const student = await Student.create({
      rollNumber: '24EE004',
      name: 'Deepak',
      year: 1,
      branch: 'EEE',
    });
    const fee = await FeeRecord.create({
      studentId: student._id,
      academicYear: '2026-27',
      feeMonth: 12,
      feeYear: 2026,
      totalFeeAmount: 4500,
      paidAmount: 0,
      outstandingAmount: 4500,
      dueDate: new Date('2026-12-28'),
      status: 'Pending',
    });

    await assert.rejects(
      () =>
        recordPaymentTransaction({
          feeRecordId: fee._id,
          amount: 1000,
          paymentMethod: 'Cash',
          actor: adminUser,
          simulateAuditFailure: true,
        }),
      /Simulated audit log failure/
    );

    const payments = await Payment.find({ feeRecordId: fee._id });
    assert.equal(payments.length, 0);

    const freshFee = await FeeRecord.findById(fee._id);
    assert.equal(freshFee.paidAmount, 0);
    assert.equal(freshFee.outstandingAmount, 4500);
  });
});
