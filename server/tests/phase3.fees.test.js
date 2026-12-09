import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_phase_3_testing_12345';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: User } = await import('../src/models/User.js');
const { default: Student } = await import('../src/models/Student.js');
const { default: FeeRecord } = await import('../src/models/FeeRecord.js');
const { default: Settings } = await import('../src/models/Settings.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { ROLES } = await import('../src/utils/constants.js');

let replSet;
let adminAgent;

describe('Phase 3: Fee Configuration & Monthly Fee Generation', () => {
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
    await Settings.deleteMany({});
    await AuditLog.collection.deleteMany({});

    const adminHash = await User.hashPassword('AdminPass123!');
    await User.create({
      name: 'Admin',
      email: 'admin@test.local',
      passwordHash: adminHash,
      role: ROLES.ADMIN,
    });

    adminAgent = request.agent(app);
    await adminAgent.post('/api/auth/login').send({
      email: 'admin@test.local',
      password: 'AdminPass123!',
    });
  });

  it('generates monthly fees, prevents duplicates, and preserves old fees after config change', async () => {
    const s1 = await Student.create({
      rollNumber: '23IT001',
      name: 'Rahul Kumar',
      year: 3,
      branch: 'IT',
    });
    await Student.create({
      rollNumber: '23IT002',
      name: 'Inactive Student',
      year: 3,
      branch: 'IT',
      status: 'Inactive',
    });

    // Generate month 10 at default 4500
    const gen1 = await adminAgent.post('/api/fees/generate').send({
      feeMonth: 10,
      feeYear: 2026,
      dueDate: '2026-10-10',
    });
    assert.equal(gen1.status, 201);
    assert.equal(gen1.body.data.createdCount, 1);
    assert.equal(gen1.body.data.totalFeeAmount, 4500);

    // Duplicate generation attempt skips already generated student
    const genDup = await adminAgent.post('/api/fees/generate').send({
      feeMonth: 10,
      feeYear: 2026,
    });
    assert.equal(genDup.status, 201);
    assert.equal(genDup.body.data.createdCount, 0);
    assert.equal(genDup.body.data.skippedCount, 1);

    // Update default monthly fee to 5000
    const updSettings = await adminAgent.put('/api/settings').send({
      defaultMonthlyFee: 5000,
    });
    assert.equal(updSettings.status, 200);

    // Generate month 11 -> should use 5000
    const gen2 = await adminAgent.post('/api/fees/generate').send({
      feeMonth: 11,
      feeYear: 2026,
      dueDate: '2026-11-10',
    });
    assert.equal(gen2.status, 201);
    assert.equal(gen2.body.data.totalFeeAmount, 5000);

    // Old month 10 fee record must still be 4500
    const oldFee = await FeeRecord.findOne({ studentId: s1._id, feeMonth: 10, feeYear: 2026 });
    const newFee = await FeeRecord.findOne({ studentId: s1._id, feeMonth: 11, feeYear: 2026 });
    assert.equal(oldFee.totalFeeAmount, 4500);
    assert.equal(newFee.totalFeeAmount, 5000);

    // Authorized adjustment with reason
    const adjRes = await adminAgent.put(`/api/fees/${oldFee._id}`).send({
      totalFeeAmount: 4200,
      reason: '5-day mess rebate approved',
    });
    assert.equal(adjRes.status, 200);
    assert.equal(adjRes.body.data.fee.totalFeeAmount, 4200);
    assert.equal(adjRes.body.data.fee.outstandingAmount, 4200);
  });
});
