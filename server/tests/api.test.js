// Set test environment variables before importing app or config
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_nammafix_at_least_32_characters_long';
process.env.OTP_SECRET = 'test_otp_secret_key_for_nammafix_at_least_32_characters_long';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.MAIL_PROVIDER = 'smtp';
process.env.MAIL_FROM = 'NammaFix <test@nammafix.example>';

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const sentEmails = [];

jest.mock('../utils/mailer', () => ({
  sendMail: jest.fn(async (payload) => {
    sentEmails.push({ type: 'mail', ...payload });
    return { delivered: true, provider: 'mock' };
  }),
  sendOtpEmail: jest.fn(async (payload) => {
    sentEmails.push({ type: 'otp', ...payload });
    return { delivered: true, provider: 'mock' };
  }),
  sendWelcomeEmail: jest.fn(async (payload) => {
    sentEmails.push({ type: 'welcome', ...payload });
    return { delivered: true, provider: 'mock' };
  }),
  sendPasswordResetSuccessEmail: jest.fn(async (payload) => {
    sentEmails.push({ type: 'password_reset_success', ...payload });
    return { delivered: true, provider: 'mock' };
  }),
  sendStatusUpdateEmail: jest.fn(async (payload) => {
    sentEmails.push({ type: 'status_update', ...payload });
    return { delivered: true, provider: 'mock' };
  }),
  sendAssignmentEmail: jest.fn(async (payload) => {
    sentEmails.push({ type: 'assignment', ...payload });
    return { delivered: true, provider: 'mock' };
  }),
}));

const app = require('../app');
const User = require('../models/User');
const Otp = require('../models/Otp');
const Complaint = require('../models/Complaint');
const AuditLog = require('../models/AuditLog');
const { validateEnv } = require('../config/env');

let mongoServer;

const latestOtpFor = (email, purpose = 'verify_email') => {
  const matches = sentEmails.filter(
    (m) => m.type === 'otp' && m.to === email.toLowerCase() && m.purpose === purpose
  );
  return matches.length ? matches[matches.length - 1].otp : null;
};

const assertNoSensitiveLeak = (obj) => {
  const serialized = JSON.stringify(obj);
  expect(serialized).not.toMatch(/"password":/);
  expect(serialized).not.toMatch(/"codeHash":/);
  expect(serialized).not.toMatch(/"otpSendTimestamps":/);
  expect(serialized).not.toMatch(/"failedLoginAttempts":/);
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  process.env.MONGO_URI = uri;
  await mongoose.connect(uri);
});

afterAll(async () => {
  await mongoose.connection.close();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  sentEmails.length = 0;
  jest.clearAllMocks();
  await Promise.all([
    User.deleteMany({}),
    Otp.deleteMany({}),
    Complaint.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);
});

describe('Environment & Health Validation', () => {
  test('GET /api/health reports connected DB and feature flags', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.db).toBe('connected');
  });

  test('validateEnv throws in production if mail config is missing', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevUri = process.env.MONGO_URI;
    process.env.NODE_ENV = 'production';
    process.env.MONGO_URI = 'mongodb+srv://user:pass@cluster.mongodb.net/nammafix';
    delete process.env.SMTP_HOST;

    expect(() => validateEnv()).toThrow(/Environment validation failed/i);

    process.env.NODE_ENV = prevEnv;
    process.env.MONGO_URI = prevUri;
  });
});

describe('Registration, OTP Verification, Lockout & Password Flows', () => {
  test('POST /api/auth/register forces citizen role, enforces strong password, hashes OTP, and returns no token', async () => {
    const weakRes = await request(app).post('/api/auth/register').send({
      name: 'Weak User',
      email: 'weak@example.com',
      password: 'password', // missing number
      ward: 'Koramangala',
    });
    expect(weakRes.status).toBe(400);

    const noWardRes = await request(app).post('/api/auth/register').send({
      name: 'No Ward User',
      email: 'noward@example.com',
      password: 'Citizen@123',
    });
    expect(noWardRes.status).toBe(400);

    const invalidWardRes = await request(app).post('/api/auth/register').send({
      name: 'Invalid Ward User',
      email: 'badward@example.com',
      password: 'Citizen@123',
      ward: 'Atlantis',
    });
    expect(invalidWardRes.status).toBe(400);

    const res = await request(app).post('/api/auth/register').send({
      name: 'Kiran Kumar',
      email: 'kiran@example.com',
      password: 'Citizen@123',
      role: 'admin', // attempted privilege escalation must be ignored
      ward: 'Koramangala',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe('kiran@example.com');
    expect(res.body.data.token).toBeUndefined();
    assertNoSensitiveLeak(res.body);

    const dbUser = await User.findOne({ email: 'kiran@example.com' });
    expect(dbUser.role).toBe('citizen');
    expect(dbUser.isEmailVerified).toBe(false);

    const otpDoc = await Otp.findOne({ email: 'kiran@example.com' });
    expect(otpDoc).toBeTruthy();
    const sentOtp = latestOtpFor('kiran@example.com', 'verify_email');
    expect(sentOtp).toMatch(/^\d{6}$/);
    expect(otpDoc.codeHash).not.toBe(sentOtp);

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Kiran Duplicate',
      email: 'kiran@example.com',
      password: 'Citizen@123',
      ward: 'Koramangala',
    });
    expect(dupRes.status).toBe(409);
  });

  test('Login is blocked before verification with 403 EMAIL_NOT_VERIFIED, and allowed after OTP verify', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'Citizen@123',
      ward: 'Jayanagar',
    });

    const blockedLogin = await request(app).post('/api/auth/login').send({
      email: 'asha@example.com',
      password: 'Citizen@123',
    });
    expect(blockedLogin.status).toBe(403);
    expect(blockedLogin.body.code).toBe('EMAIL_NOT_VERIFIED');

    const otp = latestOtpFor('asha@example.com', 'verify_email');
    const verifyRes = await request(app).post('/api/auth/verify-email').send({
      email: 'asha@example.com',
      otp,
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.token).toBeTruthy();
    expect(verifyRes.body.data.user.isEmailVerified).toBe(true);
    assertNoSensitiveLeak(verifyRes.body);
    expect(sentEmails.some((m) => m.type === 'welcome' && m.to === 'asha@example.com')).toBe(true);

    const okLogin = await request(app).post('/api/auth/login').send({
      email: 'asha@example.com',
      password: 'Citizen@123',
    });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.data.token).toBeTruthy();
  });

  test('OTP rejects wrong codes, invalidates after 5 wrong attempts, and rejects expired OTPs', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Attempt Tester',
      email: 'attempts@example.com',
      password: 'Citizen@123',
      ward: 'HSR Layout',
    });

    const realOtp = latestOtpFor('attempts@example.com', 'verify_email');
    const wrongOtp = realOtp === '000000' ? '111111' : '000000';

    for (let i = 1; i <= 4; i += 1) {
      const bad = await request(app).post('/api/auth/verify-email').send({
        email: 'attempts@example.com',
        otp: wrongOtp,
      });
      expect(bad.status).toBe(400);
      expect(bad.body.data.attemptsRemaining).toBe(5 - i);
    }

    const fifthBad = await request(app).post('/api/auth/verify-email').send({
      email: 'attempts@example.com',
      otp: wrongOtp,
    });
    expect(fifthBad.status).toBe(400);
    expect(fifthBad.body.code).toBe('OTP_MAX_ATTEMPTS');

    // Real OTP must now be invalidated
    const afterLock = await request(app).post('/api/auth/verify-email').send({
      email: 'attempts@example.com',
      otp: realOtp,
    });
    expect(afterLock.status).toBe(400);

    // Backdate resend timestamp so cooldown passes, issue a fresh OTP, then expire it
    await Promise.all([
      User.updateOne(
        { email: 'attempts@example.com' },
        { $set: { otpSendTimestamps: [new Date(Date.now() - 65000)] } }
      ),
      Otp.updateMany(
        { email: 'attempts@example.com' },
        { $set: { lastSentAt: new Date(Date.now() - 65000) } }
      ),
    ]);
    const resendRes = await request(app).post('/api/auth/resend-otp').send({
      email: 'attempts@example.com',
    });
    expect(resendRes.status).toBe(200);
    const secondOtp = latestOtpFor('attempts@example.com', 'verify_email');

    await Otp.updateOne(
      { email: 'attempts@example.com', invalidated: false },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );
    const expiredRes = await request(app).post('/api/auth/verify-email').send({
      email: 'attempts@example.com',
      otp: secondOtp,
    });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.code).toBe('OTP_EXPIRED');
  });

  test('Resend OTP enforces 60s cooldown, hourly limit of 5, and returns generic reply for unknown emails', async () => {
    const unknownRes = await request(app).post('/api/auth/resend-otp').send({
      email: 'nobody@example.com',
    });
    expect(unknownRes.status).toBe(200);

    await request(app).post('/api/auth/register').send({
      name: 'Cooldown Tester',
      email: 'cooldown@example.com',
      password: 'Citizen@123',
      ward: 'Indiranagar',
    });

    const immediateResend = await request(app).post('/api/auth/resend-otp').send({
      email: 'cooldown@example.com',
    });
    expect(immediateResend.status).toBe(429);

    // Simulate 5 sends in the last hour (>60s ago for last entry)
    const now = Date.now();
    await Promise.all([
      User.updateOne(
        { email: 'cooldown@example.com' },
        {
          $set: {
            otpSendTimestamps: [
              new Date(now - 50 * 60000),
              new Date(now - 40 * 60000),
              new Date(now - 30 * 60000),
              new Date(now - 20 * 60000),
              new Date(now - 2 * 60000),
            ],
          },
        }
      ),
      Otp.updateMany(
        { email: 'cooldown@example.com' },
        { $set: { lastSentAt: new Date(now - 2 * 60000) } }
      ),
    ]);

    const sixthResend = await request(app).post('/api/auth/resend-otp').send({
      email: 'cooldown@example.com',
    });
    expect(sixthResend.status).toBe(429);
    expect(sixthResend.body.code).toBe('OTP_HOURLY_LIMIT');
  });

  test('5 failed logins lock account for 15 minutes and unknown vs wrong password return identical error', async () => {
    await User.create({
      name: 'Lockout User',
      email: 'lock@example.com',
      password: 'Citizen@123',
      role: 'citizen',
      isEmailVerified: true,
      isActive: true,
    });

    const unknownLogin = await request(app).post('/api/auth/login').send({
      email: 'doesnotexist@example.com',
      password: 'WrongPassword1',
    });
    const wrongPass = await request(app).post('/api/auth/login').send({
      email: 'lock@example.com',
      password: 'WrongPassword1',
    });

    expect(unknownLogin.status).toBe(401);
    expect(wrongPass.status).toBe(401);
    expect(wrongPass.body.message).toBe(unknownLogin.body.message);

    for (let i = 0; i < 4; i += 1) {
      const fail = await request(app).post('/api/auth/login').send({
        email: 'lock@example.com',
        password: 'WrongPassword1',
      });
      expect(fail.status).toBe(401);
    }

    // 6th attempt even with CORRECT password must be locked (423)
    const lockedAttempt = await request(app).post('/api/auth/login').send({
      email: 'lock@example.com',
      password: 'Citizen@123',
    });
    expect(lockedAttempt.status).toBe(423);
    expect(lockedAttempt.body.code).toBe('ACCOUNT_LOCKED');
  });

  test('Forgot/reset password and change-password invalidate older JWT tokens via passwordChangedAt', async () => {
    await User.create({
      name: 'Reset User',
      email: 'reset@example.com',
      password: 'Citizen@123',
      role: 'citizen',
      isEmailVerified: true,
      isActive: true,
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'reset@example.com',
      password: 'Citizen@123',
    });
    const oldToken = loginRes.body.data.token;

    const forgotRes = await request(app).post('/api/auth/forgot-password').send({
      email: 'reset@example.com',
    });
    expect(forgotRes.status).toBe(200);

    const resetOtp = latestOtpFor('reset@example.com', 'reset_password');
    expect(resetOtp).toMatch(/^\d{6}$/);

    // Ensure token iat is strictly earlier than passwordChangedAt
    await new Promise((r) => setTimeout(r, 1100));

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      email: 'reset@example.com',
      otp: resetOtp,
      newPassword: 'NewCitizen@99',
    });
    expect(resetRes.status).toBe(200);

    const oldMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${oldToken}`);
    expect(oldMe.status).toBe(401);

    const newLogin = await request(app).post('/api/auth/login').send({
      email: 'reset@example.com',
      password: 'NewCitizen@99',
    });
    expect(newLogin.status).toBe(200);
    const secondToken = newLogin.body.data.token;

    await new Promise((r) => setTimeout(r, 1100));

    const changeRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${secondToken}`)
      .send({
        currentPassword: 'NewCitizen@99',
        newPassword: 'ChangedCitizen@77',
      });
    expect(changeRes.status).toBe(200);
    expect(changeRes.body.data.token).toBeTruthy();

    const staleAfterChange = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${secondToken}`);
    expect(staleAfterChange.status).toBe(401);

    const freshMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${changeRes.body.data.token}`);
    expect(freshMe.status).toBe(200);
  });
});

describe('Role Authorization, Ownership, Lifecycle, Audit Logs & User Activation', () => {
  const loginAs = async (email, password) => {
    const res = await request(app).post('/api/auth/login').send({ email, password });
    return { token: res.body.data.token, user: res.body.data.user };
  };

  let adminAuth;
  let officialKoraAuth;
  let officialIndAuth;
  let citizen1Auth;
  let citizen2Auth;

  beforeEach(async () => {
    await User.create([
      {
        name: 'Admin One',
        email: 'admin@nammafix.com',
        password: 'Admin@123',
        role: 'admin',
        isEmailVerified: true,
        isActive: true,
      },
      {
        name: 'Official Kora',
        email: 'off.kora@nammafix.com',
        password: 'Official@123',
        role: 'official',
        ward: 'Koramangala',
        department: 'Roads',
        isEmailVerified: true,
        isActive: true,
      },
      {
        name: 'Official Ind',
        email: 'off.ind@nammafix.com',
        password: 'Official@123',
        role: 'official',
        ward: 'Indiranagar',
        department: 'Drainage',
        isEmailVerified: true,
        isActive: true,
      },
      {
        name: 'Citizen One',
        email: 'cit1@nammafix.com',
        password: 'Citizen@123',
        role: 'citizen',
        ward: 'Koramangala',
        isEmailVerified: true,
        isActive: true,
      },
      {
        name: 'Citizen Two',
        email: 'cit2@nammafix.com',
        password: 'Citizen@123',
        role: 'citizen',
        ward: 'Koramangala',
        isEmailVerified: true,
        isActive: true,
      },
    ]);

    adminAuth = await loginAs('admin@nammafix.com', 'Admin@123');
    officialKoraAuth = await loginAs('off.kora@nammafix.com', 'Official@123');
    officialIndAuth = await loginAs('off.ind@nammafix.com', 'Official@123');
    citizen1Auth = await loginAs('cit1@nammafix.com', 'Citizen@123');
    citizen2Auth = await loginAs('cit2@nammafix.com', 'Citizen@123');
  });

  test('Protected routes enforce 401 without token and 403 for unauthorized roles', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/complaints/mine')).status).toBe(401);
    expect((await request(app).get('/api/admin/users')).status).toBe(401);
    expect((await request(app).get('/api/admin/audit-logs')).status).toBe(401);

    // Citizen blocked from staff/admin routes
    expect(
      (
        await request(app)
          .get('/api/admin/analytics')
          .set('Authorization', `Bearer ${citizen1Auth.token}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get('/api/admin/audit-logs')
          .set('Authorization', `Bearer ${citizen1Auth.token}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get('/api/complaints')
          .set('Authorization', `Bearer ${citizen1Auth.token}`)
      ).status
    ).toBe(403);

    // Official blocked from admin routes
    expect(
      (
        await request(app)
          .post('/api/admin/officials')
          .set('Authorization', `Bearer ${officialKoraAuth.token}`)
          .send({})
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get('/api/admin/users')
          .set('Authorization', `Bearer ${officialKoraAuth.token}`)
      ).status
    ).toBe(403);
  });

  test('Full complaint lifecycle, ownership, ward checks, upvotes, feedback, email notifications, and audit logs', async () => {
    // Missing ward -> 400
    const missingWard = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${citizen1Auth.token}`)
      .send({
        title: 'No ward pothole',
        description: 'Testing mandatory ward',
        category: 'Pothole',
        address: '100 Feet Road',
      });
    expect(missingWard.status).toBe(400);

    // Spoofed image magic bytes -> 400
    const fakeImg = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${citizen1Auth.token}`)
      .field('title', 'Spoofed upload')
      .field('description', 'Should fail magic bytes check')
      .field('category', 'Pothole')
      .field('ward', 'Koramangala')
      .field('address', 'Koramangala 4th Block')
      .attach('image', Buffer.from('not-actually-a-png-header'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    expect(fakeImg.status).toBe(400);

    // Valid complaint submission
    const createRes = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${citizen1Auth.token}`)
      .send({
        title: 'Deep pothole near Sony World signal',
        description: 'Large crater holding rainwater.',
        category: 'Pothole',
        ward: 'Koramangala',
        address: '100 Feet Road, Koramangala',
        priority: 'High',
      });
    expect(createRes.status).toBe(201);
    const complaintId = createRes.body.data.complaint._id;

    // Citizen2 cannot view citizen1 complaint directly
    const forbiddenView = await request(app)
      .get(`/api/complaints/${complaintId}`)
      .set('Authorization', `Bearer ${citizen2Auth.token}`);
    expect(forbiddenView.status).toBe(403);

    // Upvotes: citizen1 cannot upvote own; citizen2 toggles on & off
    expect(
      (
        await request(app)
          .post(`/api/complaints/${complaintId}/upvote`)
          .set('Authorization', `Bearer ${citizen1Auth.token}`)
      ).status
    ).toBe(400);
    const upvoteOn = await request(app)
      .post(`/api/complaints/${complaintId}/upvote`)
      .set('Authorization', `Bearer ${citizen2Auth.token}`);
    expect(upvoteOn.status).toBe(200);
    expect(upvoteOn.body.data.upvoteCount).toBe(1);

    // Community list leaks no personal names or emails
    const community = await request(app)
      .get('/api/complaints/community?ward=Koramangala')
      .set('Authorization', `Bearer ${citizen2Auth.token}`);
    expect(community.status).toBe(200);
    expect(JSON.stringify(community.body)).not.toContain('cit1@nammafix.com');
    expect(JSON.stringify(community.body)).not.toContain('Citizen One');

    // Admin assigns to Koramangala official -> triggers assignment + status update emails
    const assignRes = await request(app)
      .patch(`/api/complaints/${complaintId}/assign`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ officialId: officialKoraAuth.user.id, priority: 'High' });
    expect(assignRes.status).toBe(200);
    expect(sentEmails.some((e) => e.type === 'assignment' && e.to === 'off.kora@nammafix.com')).toBe(
      true
    );

    // Indiranagar official cannot update Koramangala complaint -> 403
    const crossWardUpdate = await request(app)
      .patch(`/api/complaints/${complaintId}/status`)
      .set('Authorization', `Bearer ${officialIndAuth.token}`)
      .send({ status: 'In Progress', remark: 'Cross ward attempt' });
    expect(crossWardUpdate.status).toBe(403);

    // Resolved without remark -> 400
    const missingRemark = await request(app)
      .patch(`/api/complaints/${complaintId}/status`)
      .set('Authorization', `Bearer ${officialKoraAuth.token}`)
      .send({ status: 'Resolved', remark: '' });
    expect(missingRemark.status).toBe(400);

    // Unresolved feedback -> 400
    expect(
      (
        await request(app)
          .patch(`/api/complaints/${complaintId}/feedback`)
          .set('Authorization', `Bearer ${citizen1Auth.token}`)
          .send({ rating: 5 })
      ).status
    ).toBe(400);

    // Official resolves with remark -> triggers status update email
    const resolveRes = await request(app)
      .patch(`/api/complaints/${complaintId}/status`)
      .set('Authorization', `Bearer ${officialKoraAuth.token}`)
      .send({ status: 'Resolved', remark: 'Asphalt patch completed.' });
    expect(resolveRes.status).toBe(200);
    expect(
      sentEmails.some(
        (e) => e.type === 'status_update' && e.to === 'cit1@nammafix.com' && e.status === 'Resolved'
      )
    ).toBe(true);

    // Invalid jump back to Pending -> 400
    expect(
      (
        await request(app)
          .patch(`/api/complaints/${complaintId}/status`)
          .set('Authorization', `Bearer ${officialKoraAuth.token}`)
          .send({ status: 'Pending', remark: 'Reopen' })
      ).status
    ).toBe(400);

    // Feedback: non-owner 403, owner 200 once, second attempt 400
    expect(
      (
        await request(app)
          .patch(`/api/complaints/${complaintId}/feedback`)
          .set('Authorization', `Bearer ${citizen2Auth.token}`)
          .send({ rating: 4 })
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/api/complaints/${complaintId}/feedback`)
          .set('Authorization', `Bearer ${citizen1Auth.token}`)
          .send({ rating: 5, feedback: 'Clean repair work' })
      ).status
    ).toBe(200);
    expect(
      (
        await request(app)
          .patch(`/api/complaints/${complaintId}/feedback`)
          .set('Authorization', `Bearer ${citizen1Auth.token}`)
          .send({ rating: 4 })
      ).status
    ).toBe(400);

    // Public stats contains no personal fields
    const pubStats = await request(app).get('/api/public/stats');
    expect(pubStats.status).toBe(200);
    expect(pubStats.body.data.totalReported).toBe(1);
    expect(pubStats.body.data.totalResolved).toBe(1);

    // Audit logs recorded assignment & status transition
    const auditRes = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminAuth.token}`);
    expect(auditRes.status).toBe(200);
    const actions = auditRes.body.data.logs.map((l) => l.action);
    expect(actions).toContain('COMPLAINT_ASSIGNED');
    expect(actions).toContain('COMPLAINT_STATUS_UPDATED');
  });

  test('Admin can deactivate another user (rejecting existing JWT), and cannot deactivate themselves', async () => {
    const selfDeactivate = await request(app)
      .patch(`/api/admin/users/${adminAuth.user.id}/status`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ isActive: false });
    expect(selfDeactivate.status).toBe(400);

    const deactivateCitizen = await request(app)
      .patch(`/api/admin/users/${citizen1Auth.user.id}/status`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ isActive: false });
    expect(deactivateCitizen.status).toBe(200);
    expect(deactivateCitizen.body.data.user.isActive).toBe(false);

    // Existing token must immediately fail protect middleware
    const meWithDeactivated = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${citizen1Auth.token}`);
    expect(meWithDeactivated.status).toBe(401);

    // Login attempt while inactive fails
    const loginWhileInactive = await request(app).post('/api/auth/login').send({
      email: 'cit1@nammafix.com',
      password: 'Citizen@123',
    });
    expect(loginWhileInactive.status).toBe(403);
  });
});
