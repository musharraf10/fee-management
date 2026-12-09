import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_phase_1_testing_12345';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: User } = await import('../src/models/User.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { ROLES } = await import('../src/utils/constants.js');

let replSet;

describe('Phase 1: Authentication & RBAC', () => {
  before(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDB(replSet.getUri());
  });

  after(async () => {
    await disconnectDB();
    if (replSet) {
      await replSet.stop();
    }
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await AuditLog.collection.deleteMany({});
  });

  it('rejects unauthenticated access to /api/auth/me', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
  });

  it('logs in admin via HTTP-only cookie, accesses /api/auth/me, and logs out', async () => {
    const hash = await User.hashPassword('AdminPass123!');
    await User.create({
      name: 'Test Admin',
      email: 'admin@test.local',
      passwordHash: hash,
      role: ROLES.ADMIN,
    });

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/login').send({
      email: 'admin@test.local',
      password: 'AdminPass123!',
    });

    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.data.user.role, 'admin');
    assert.equal(loginRes.body.data.user.passwordHash, undefined);
    assert.ok(loginRes.headers['set-cookie']?.[0]?.includes('HttpOnly'));

    const meRes = await agent.get('/api/auth/me');
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, 'admin@test.local');

    const logoutRes = await agent.post('/api/auth/logout');
    assert.equal(logoutRes.status, 200);

    const meAfterLogout = await agent.get('/api/auth/me');
    assert.equal(meAfterLogout.status, 401);

    const logs = await AuditLog.find().sort({ createdAt: 1 });
    assert.equal(logs.length, 2);
    assert.equal(logs[0].action, 'LOGIN');
    assert.equal(logs[1].action, 'LOGOUT');
  });

  it('records failed login attempt and blocks viewer from admin routes', async () => {
    const hash = await User.hashPassword('ViewerPass123!');
    await User.create({
      name: 'Test Viewer',
      email: 'viewer@test.local',
      passwordHash: hash,
      role: ROLES.VIEWER,
    });

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'viewer@test.local',
      password: 'WrongPassword',
    });
    assert.equal(badLogin.status, 401);

    const agent = request.agent(app);
    const goodLogin = await agent.post('/api/auth/login').send({
      email: 'viewer@test.local',
      password: 'ViewerPass123!',
    });
    assert.equal(goodLogin.status, 200);

    const deniedRes = await agent.get('/api/auth/users');
    assert.equal(deniedRes.status, 403);

    const deniedLogs = await AuditLog.find({ action: 'AUTH_DENIED' });
    assert.equal(deniedLogs.length, 1);

    const failedLoginLogs = await AuditLog.find({ action: 'LOGIN_FAILED' });
    assert.equal(failedLoginLogs.length, 1);
  });

  it('prevents modification or deletion of AuditLog via Mongoose', async () => {
    const log = await AuditLog.create({
      userName: 'Tester',
      action: 'LOGIN',
      module: 'Auth',
      description: 'Test log',
    });

    await assert.rejects(
      () => AuditLog.updateOne({ _id: log._id }, { description: 'Tampered' }),
      /append-only/
    );
    await assert.rejects(() => AuditLog.deleteOne({ _id: log._id }), /append-only/);
  });

  it('rejects expired JWT authentication tokens with 401', async () => {
    const hash = await User.hashPassword('AdminPass123!');
    const admin = await User.create({
      name: 'Expired Token Tester',
      email: 'expired@test.local',
      passwordHash: hash,
      role: ROLES.ADMIN,
    });

    const expiredToken = jwt.sign(
      { sub: admin._id.toString(), role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`hmf_token=${expiredToken}`]);

    assert.equal(res.status, 401);
  });
});
