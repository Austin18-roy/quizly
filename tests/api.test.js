const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-jwt-secret-key-for-quizly-integration-suite';
process.env.JWT_EXPIRES_IN = '1h';
process.env.ADMIN_NAME = 'Test Admin';
process.env.ADMIN_EMAIL = 'admin-test@quizly.io';
process.env.ADMIN_PASSWORD = 'AdminTestPassword123!';

const { connectDB } = require('../config/db');
const { seedDatabase } = require('../config/seed');
const { createApp } = require('../server');
const User = require('../models/User');
const Attempt = require('../models/Attempt');

let mongod;
let server;
let baseUrl;

let userToken;
let user2Token;
let adminToken;
let seededCategoryId;
let createdCategoryId;
let createdQuestionId;
let attemptId;

async function apiFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await res.json();
  return { status: res.status, data };
}

describe('QUIZLY Full-Stack API Integration Tests', () => {
  before(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await connectDB(uri);
    const seedSummary = await seedDatabase();
    assert.equal(seedSummary.categoriesCreated, 6);
    assert.equal(seedSummary.questionsCreated, 60);

    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  });

  it('1. Registers a new student user and hashes password in MongoDB', async () => {
    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: { name: 'Elena Student', email: 'elena.student@example.com', password: 'Password123!' }
    });
    assert.equal(res.status, 201);
    assert.ok(res.data.token);
    assert.equal(res.data.user.role, 'user');

    const dbUser = await User.findOne({ email: 'elena.student@example.com' }).select('+password');
    assert.ok(dbUser);
    assert.notEqual(dbUser.password, 'Password123!');
    assert.ok(dbUser.password.startsWith('$2'));

    // Register a second student for isolation & leaderboard tests
    const res2 = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: { name: 'Marcus Peer', email: 'marcus.peer@example.com', password: 'Password123!' }
    });
    assert.equal(res2.status, 201);
    user2Token = res2.data.token;
  });

  it('2. Logs in as student user and fetches /api/auth/me', async () => {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'elena.student@example.com', password: 'Password123!' }
    });
    assert.equal(res.status, 200);
    assert.ok(res.data.token);
    userToken = res.data.token;

    const me = await apiFetch('/api/auth/me', { token: userToken });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'elena.student@example.com');
  });

  it('3. Logs in as seeded admin via /api/auth/admin/login', async () => {
    const res = await apiFetch('/api/auth/admin/login', {
      method: 'POST',
      body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.user.role, 'admin');
    adminToken = res.data.token;
  });

  it('4. Rejects invalid credentials and cross-role login attempts', async () => {
    const wrongPass = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'elena.student@example.com', password: 'WrongPassword!' }
    });
    assert.equal(wrongPass.status, 401);

    const userAsAdmin = await apiFetch('/api/auth/admin/login', {
      method: 'POST',
      body: { email: 'elena.student@example.com', password: 'Password123!' }
    });
    assert.equal(userAsAdmin.status, 403);

    const adminAsUser = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }
    });
    assert.equal(adminAsUser.status, 403);
  });

  it('5-7. Admin creates, edits, and deletes a category', async () => {
    const createRes = await apiFetch('/api/categories', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Cloud Security',
        subtitle: 'DevSecOps',
        description: 'IAM policies, TLS certificates, and cloud perimeter defense.',
        difficulty: 'Intermediate',
        timeLimitMinutes: 10,
        passPercentage: 70
      }
    });
    assert.equal(createRes.status, 201);
    createdCategoryId = createRes.data.category.id;

    const editRes = await apiFetch(`/api/categories/${createdCategoryId}`, {
      method: 'PUT',
      token: adminToken,
      body: {
        name: 'Cloud Security & IAM',
        subtitle: 'DevSecOps',
        description: 'Updated description for IAM, KMS, and zero-trust architecture.',
        difficulty: 'Advanced',
        timeLimitMinutes: 12,
        passPercentage: 75
      }
    });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.data.category.name, 'Cloud Security & IAM');
    assert.equal(editRes.data.category.difficulty, 'Advanced');

    const delRes = await apiFetch(`/api/categories/${createdCategoryId}`, {
      method: 'DELETE',
      token: adminToken
    });
    assert.equal(delRes.status, 200);

    const listRes = await apiFetch('/api/categories');
    assert.equal(listRes.status, 200);
    assert.ok(listRes.data.categories.length >= 6);
    seededCategoryId = listRes.data.categories[0].id;
  });

  it('8-10. Admin creates, edits, and deletes a question', async () => {
    const createQ = await apiFetch('/api/questions', {
      method: 'POST',
      token: adminToken,
      body: {
        categoryId: seededCategoryId,
        questionText: 'Which HTTP header specifies the media type of the resource?',
        options: ['Content-Type', 'Accept-Charset', 'Host', 'Connection'],
        correctAnswer: 0,
        explanation: 'Content-Type indicates the original media type of the entity body.'
      }
    });
    assert.equal(createQ.status, 201);
    createdQuestionId = createQ.data.question.id;

    const editQ = await apiFetch(`/api/questions/${createdQuestionId}`, {
      method: 'PUT',
      token: adminToken,
      body: {
        categoryId: seededCategoryId,
        questionText: 'Which HTTP header indicates the media type of the payload?',
        options: ['Content-Type', 'Accept-Language', 'ETag', 'Referer'],
        correctAnswer: 0,
        explanation: 'Updated explanation: Content-Type describes payload MIME type.'
      }
    });
    assert.equal(editQ.status, 200);
    assert.equal(editQ.data.question.options[1], 'Accept-Language');

    const delQ = await apiFetch(`/api/questions/${createdQuestionId}`, {
      method: 'DELETE',
      token: adminToken
    });
    assert.equal(delQ.status, 200);
  });

  it('11-14. Starts quiz without leaking answers, submits answers, computes score & persists result', async () => {
    const startRes = await apiFetch('/api/quiz/start', {
      method: 'POST',
      token: userToken,
      body: { categoryId: seededCategoryId }
    });
    assert.equal(startRes.status, 201);
    assert.ok(startRes.data.attemptId);
    assert.equal(startRes.data.questions.length, 10);

    // Ensure correctAnswer and explanation are NEVER leaked before submission
    for (const q of startRes.data.questions) {
      assert.equal(q.correctAnswer, undefined);
      assert.equal(q.explanation, undefined);
    }

    attemptId = startRes.data.attemptId;

    // Look up true answers directly in DB only for assertion verification in test
    const Question = require('../models/Question');
    const dbQuestions = await Question.find({ category: seededCategoryId }).select('+correctAnswer');
    const answerLookup = new Map(dbQuestions.map((q) => [q._id.toString(), q.correctAnswer]));

    // Submit 8 correct and 2 intentionally wrong answers
    const answersPayload = {};
    startRes.data.questions.forEach((q, idx) => {
      const truth = answerLookup.get(q.id);
      answersPayload[q.id] = idx < 8 ? truth : (truth + 1) % 4;
    });

    const submitRes = await apiFetch('/api/quiz/submit', {
      method: 'POST',
      token: userToken,
      body: { attemptId, answers: answersPayload }
    });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.data.attempt.score, 8);
    assert.equal(submitRes.data.attempt.totalQuestions, 10);
    assert.equal(submitRes.data.attempt.percentage, 80);
    assert.equal(submitRes.data.attempt.passed, true);
    assert.ok(submitRes.data.attempt.timeTaken >= 1);
    assert.equal(submitRes.data.questions.length, 10);
    assert.notEqual(submitRes.data.questions[0].correctAnswer, undefined);

    // Double submission must be rejected with 409 Conflict
    const doubleSubmit = await apiFetch('/api/quiz/submit', {
      method: 'POST',
      token: userToken,
      body: { attemptId, answers: answersPayload }
    });
    assert.equal(doubleSubmit.status, 409);

    // Persisted result lookup
    const resultRes = await apiFetch(`/api/results/${attemptId}`, { token: userToken });
    assert.equal(resultRes.status, 200);
    assert.equal(resultRes.data.attempt.score, 8);
    assert.equal(resultRes.data.attempt.percentage, 80);
  });

  it('Rejects expired quiz submissions via server-side timer validation', async () => {
    const startRes = await apiFetch('/api/quiz/start', {
      method: 'POST',
      token: user2Token,
      body: { categoryId: seededCategoryId }
    });
    assert.equal(startRes.status, 201);
    const expiredAttemptId = startRes.data.attemptId;

    // Backdate expiresAt in MongoDB past the grace buffer to simulate an expired quiz
    await Attempt.findByIdAndUpdate(expiredAttemptId, {
      $set: { expiresAt: new Date(Date.now() - 60000) }
    });

    const expiredSubmit = await apiFetch('/api/quiz/submit', {
      method: 'POST',
      token: user2Token,
      body: { attemptId: expiredAttemptId, answers: {} }
    });
    assert.equal(expiredSubmit.status, 400);
  });

  it('15-16. Returns user quiz history and real database-driven leaderboard', async () => {
    const histRes = await apiFetch('/api/history', { token: userToken });
    assert.equal(histRes.status, 200);
    assert.equal(histRes.data.history.length, 1);
    assert.equal(histRes.data.stats.totalAttempts, 1);
    assert.equal(histRes.data.stats.averageScore, 80);

    const lbRes = await apiFetch('/api/leaderboard');
    assert.equal(lbRes.status, 200);
    assert.ok(lbRes.data.leaderboard.length >= 1);
    assert.equal(lbRes.data.leaderboard[0].name, 'Elena Student');
    assert.equal(lbRes.data.leaderboard[0].points, 160);
  });

  it('17-18. Updates profile and changes password securely', async () => {
    const profRes = await apiFetch('/api/profile', {
      method: 'PUT',
      token: userToken,
      body: {
        name: 'Elena Updated',
        email: 'elena.student@example.com',
        bio: 'Updated bio for full-stack testing.'
      }
    });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.data.user.name, 'Elena Updated');

    const badPass = await apiFetch('/api/profile/password', {
      method: 'PUT',
      token: userToken,
      body: { currentPassword: 'WrongCurrentPassword', newPassword: 'NewPassword456!' }
    });
    assert.equal(badPass.status, 400);

    const goodPass = await apiFetch('/api/profile/password', {
      method: 'PUT',
      token: userToken,
      body: { currentPassword: 'Password123!', newPassword: 'NewPassword456!' }
    });
    assert.equal(goodPass.status, 200);

    const oldLogin = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'elena.student@example.com', password: 'Password123!' }
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'elena.student@example.com', password: 'NewPassword456!' }
    });
    assert.equal(newLogin.status, 200);
  });

  it('19-20. Enforces user and admin role-based access restrictions', async () => {
    // Ordinary user blocked from admin category, question, stats, user endpoints
    const catDeny = await apiFetch('/api/categories', {
      method: 'POST',
      token: userToken,
      body: { name: 'Blocked', description: 'Should fail with 403 Forbidden' }
    });
    assert.equal(catDeny.status, 403);

    const qListDeny = await apiFetch('/api/questions', { token: userToken });
    assert.equal(qListDeny.status, 403);

    const adminStatsDeny = await apiFetch('/api/admin/stats', { token: userToken });
    assert.equal(adminStatsDeny.status, 403);

    // User 2 cannot view User 1's quiz result
    const otherResultDeny = await apiFetch(`/api/results/${attemptId}`, { token: user2Token });
    assert.equal(otherResultDeny.status, 403);

    // Admin CAN view all results and stats
    const adminResults = await apiFetch('/api/results', { token: adminToken });
    assert.equal(adminResults.status, 200);
    assert.ok(adminResults.data.results.length >= 1);

    const adminStats = await apiFetch('/api/admin/stats', { token: adminToken });
    assert.equal(adminStats.status, 200);
    assert.equal(adminStats.data.stats.totalQuestions, 60);

    // Unauthenticated request blocked with 401
    const unauth = await apiFetch('/api/history');
    assert.equal(unauth.status, 401);
  });
});
