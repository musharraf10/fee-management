import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_phase_5_testing_12345';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: User } = await import('../src/models/User.js');
const { default: Student } = await import('../src/models/Student.js');
const { default: FeeRecord } = await import('../src/models/FeeRecord.js');
const { ROLES } = await import('../src/utils/constants.js');

let replSet;
let viewerAgent;

describe('Phase 5: Due & Overdue Students', () => {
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

    const viewerHash = await User.hashPassword('ViewerPass123!');
    await User.create({
      name: 'Viewer',
      email: 'viewer@test.local',
      passwordHash: viewerHash,
      role: ROLES.VIEWER,
    });

    viewerAgent = request.agent(app);
    await viewerAgent.post('/api/auth/login').send({
      email: 'viewer@test.local',
      password: 'ViewerPass123!',
    });
  });

  it('filters overdue, due_today, due_this_week, paid and calculates daysOverdue', async () => {
    const [s1, s2, s3] = await Student.create([
      { rollNumber: '23IT001', name: 'Overdue Student', year: 3, branch: 'IT' },
      { rollNumber: '23CS002', name: 'Upcoming Student', year: 2, branch: 'CSE' },
      { rollNumber: '24EC003', name: 'Paid Student', year: 1, branch: 'ECE' },
    ]);

    const now = new Date();
    const fiveDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 5);
    const inThreeDays = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3);

    await FeeRecord.create([
      {
        studentId: s1._id,
        academicYear: '2026-27',
        feeMonth: 11,
        feeYear: 2026,
        totalFeeAmount: 4500,
        paidAmount: 1000,
        outstandingAmount: 3500,
        dueDate: fiveDaysAgo,
        status: 'Partially Paid',
      },
      {
        studentId: s2._id,
        academicYear: '2026-27',
        feeMonth: 12,
        feeYear: 2026,
        totalFeeAmount: 4500,
        paidAmount: 0,
        outstandingAmount: 4500,
        dueDate: inThreeDays,
        status: 'Pending',
      },
      {
        studentId: s3._id,
        academicYear: '2026-27',
        feeMonth: 12,
        feeYear: 2026,
        totalFeeAmount: 4500,
        paidAmount: 4500,
        outstandingAmount: 0,
        dueDate: fiveDaysAgo,
        status: 'Paid',
      },
    ]);

    const overdueRes = await viewerAgent.get('/api/dues/overdue');
    assert.equal(overdueRes.status, 200);
    assert.equal(overdueRes.body.data.dues.length, 1);
    assert.equal(overdueRes.body.data.dues[0].student.rollNumber, '23IT001');
    assert.equal(overdueRes.body.data.dues[0].status, 'Overdue');
    assert.equal(overdueRes.body.data.dues[0].daysOverdue, 5);

    const upcomingRes = await viewerAgent.get('/api/dues/upcoming');
    assert.equal(upcomingRes.status, 200);
    assert.equal(upcomingRes.body.data.dues.length, 1);
    assert.equal(upcomingRes.body.data.dues[0].student.rollNumber, '23CS002');

    const paidRes = await viewerAgent.get('/api/dues?filter=paid');
    assert.equal(paidRes.status, 200);
    assert.equal(paidRes.body.data.dues.length, 1);
    assert.equal(paidRes.body.data.dues[0].student.rollNumber, '24EC003');
  });
});
