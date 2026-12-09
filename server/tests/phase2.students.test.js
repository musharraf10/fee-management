import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import XLSX from 'xlsx';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_phase_2_testing_12345';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: User } = await import('../src/models/User.js');
const { default: Student } = await import('../src/models/Student.js');
const { default: ImportJob } = await import('../src/models/ImportJob.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { ROLES } = await import('../src/utils/constants.js');

let replSet;
let adminAgent;
let viewerAgent;

describe('Phase 2: Student CRUD & Excel Import/Export', () => {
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
    await ImportJob.deleteMany({});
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

  it('creates, searches, filters, updates, and deactivates students, rejecting duplicates', async () => {
    const createRes = await adminAgent.post('/api/students').send({
      rollNumber: '23it001',
      name: 'Rahul Kumar',
      year: 3,
      branch: 'it',
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.student.rollNumber, '23IT001');
    assert.equal(createRes.body.data.student.branch, 'IT');

    const dupRes = await adminAgent.post('/api/students').send({
      rollNumber: '23IT001',
      name: 'Duplicate',
      year: 3,
      branch: 'IT',
    });
    assert.equal(dupRes.status, 409);

    const viewerCreate = await viewerAgent.post('/api/students').send({
      rollNumber: '23CS002',
      name: 'Blocked Viewer',
      year: 2,
      branch: 'CSE',
    });
    assert.equal(viewerCreate.status, 403);

    const listRes = await viewerAgent.get('/api/students?search=Rahul&year=3&branch=IT');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.students.length, 1);

    const studentId = createRes.body.data.student._id;
    const updateRes = await adminAgent.put(`/api/students/${studentId}`).send({
      name: 'Rahul K.',
      year: 4,
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.student.name, 'Rahul K.');
    assert.equal(updateRes.body.data.student.year, 4);

    const deactRes = await adminAgent.patch(`/api/students/${studentId}/deactivate`);
    assert.equal(deactRes.status, 200);
    assert.equal(deactRes.body.data.student.status, 'Inactive');
  });

  it('previews and confirms Excel student import, detecting duplicates and invalid rows', async () => {
    await Student.create({
      rollNumber: '23IT001',
      name: 'Existing Rahul',
      year: 3,
      branch: 'IT',
    });

    const rows = [
      { 'Roll Number': '23IT001', Name: 'Existing Rahul', Year: 3, Branch: 'IT' }, // DB duplicate
      { 'Roll Number': '23CS002', Name: 'Kiran Kumar', Year: 2, Branch: 'CSE' }, // Valid
      { 'Roll Number': '23CS002', Name: 'Kiran Dup', Year: 2, Branch: 'CSE' }, // File duplicate
      { 'Roll Number': '24EC003', Name: 'Suresh', Year: 5, Branch: 'ECE' }, // Invalid year
      { 'Roll Number': '', Name: 'Missing Roll', Year: 1, Branch: 'EEE' }, // Missing mandatory
    ];
    const ws = XLSX.utils.json_to_sheet(rows, {
      header: ['Roll Number', 'Name', 'Year', 'Branch'],
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Students');
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const previewRes = await adminAgent
      .post('/api/import/preview')
      .attach('file', buffer, 'students.xlsx');

    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.body.data.summary.totalRows, 5);
    assert.equal(previewRes.body.data.summary.validCount, 1);
    assert.equal(previewRes.body.data.summary.duplicateCount, 2);
    assert.equal(previewRes.body.data.summary.invalidCount, 2);
    assert.equal(previewRes.body.data.summary.rejectedCount, 4);

    const allPreviewRows = [
      ...previewRes.body.data.validRows,
      ...previewRes.body.data.duplicateRows,
      ...previewRes.body.data.invalidRows,
    ];

    const confirmRes = await adminAgent.post('/api/import/confirm').send({
      fileName: 'students.xlsx',
      rows: allPreviewRows,
    });

    assert.equal(confirmRes.status, 201);
    assert.equal(confirmRes.body.data.summary.successCount, 1);
    assert.equal(confirmRes.body.data.summary.rejectedCount, 4);

    const historyRes = await adminAgent.get('/api/import/history');
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.body.data.jobs.length, 1);

    const exportRes = await adminAgent.get('/api/export/students');
    assert.equal(exportRes.status, 200);
    assert.ok(
      exportRes.headers['content-type'].includes(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      )
    );
  });
});
