const express = require('express');
const mongoose = require('mongoose');
const { param } = require('express-validator');
const Attempt = require('../models/Attempt');
const Question = require('../models/Question');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

async function computeLeaderboard(options = {}) {
  const match = { status: 'completed' };
  if (options.categoryId && options.categoryId !== 'all' && mongoose.Types.ObjectId.isValid(options.categoryId)) {
    match.category = new mongoose.Types.ObjectId(options.categoryId);
  }

  const pipeline = [
    { $match: match },
    {
      $lookup: {
        from: 'users',
        localField: 'user',
        foreignField: '_id',
        as: 'userDoc'
      }
    },
    { $unwind: '$userDoc' },
    {
      $match: {
        'userDoc.role': 'user',
        'userDoc.status': { $ne: 'suspended' }
      }
    },
    {
      $group: {
        _id: '$userDoc._id',
        name: { $first: '$userDoc.name' },
        email: { $first: '$userDoc.email' },
        quizzesCompleted: { $sum: 1 },
        averageScore: { $avg: '$percentage' },
        bestScore: { $max: '$percentage' },
        points: { $sum: { $multiply: ['$score', 20] } }
      }
    },
    {
      $sort: {
        points: -1,
        averageScore: -1,
        quizzesCompleted: -1
      }
    }
  ];

  const rows = await Attempt.aggregate(pipeline);
  let ranked = rows.map((row, idx) => ({
    rank: idx + 1,
    userId: row._id.toString(),
    name: row.name,
    email: row.email,
    quizzesCompleted: row.quizzesCompleted,
    averageScore: Math.round(row.averageScore || 0),
    bestScore: row.bestScore || 0,
    points: row.points || 0
  }));

  if (options.search && String(options.search).trim()) {
    const q = String(options.search).trim().toLowerCase();
    ranked = ranked.filter((r) => r.name.toLowerCase().includes(q));
  }

  return ranked;
}

async function computeUserStats(userId) {
  const attempts = await Attempt.find({ user: userId, status: 'completed' })
    .populate('category', 'name slug')
    .sort({ completedAt: -1 });

  const totalAttempts = attempts.length;
  const averageScore = totalAttempts > 0
    ? Math.round(attempts.reduce((sum, a) => sum + a.percentage, 0) / totalAttempts)
    : 0;

  let bestAttempt = null;
  for (const a of attempts) {
    if (!bestAttempt || a.percentage > bestAttempt.percentage) {
      bestAttempt = a;
    }
  }

  const categoriesAttempted = new Set(attempts.map((a) => a.category?._id?.toString() || a.category?.toString())).size;
  const board = await computeLeaderboard({});
  const rankEntry = board.find((r) => r.userId === userId.toString());

  return {
    totalAttempts,
    categoriesAttempted,
    averageScore,
    bestScore: bestAttempt ? bestAttempt.percentage : 0,
    bestCategory: bestAttempt?.category?.name || 'No attempts yet',
    rank: rankEntry ? rankEntry.rank : null
  };
}

function formatAttemptRow(a) {
  return {
    id: a._id.toString(),
    userId: a.user?._id ? a.user._id.toString() : a.user.toString(),
    userName: a.user?.name || 'Unknown Learner',
    userEmail: a.user?.email || '',
    categoryId: a.category?._id ? a.category._id.toString() : a.category.toString(),
    categoryName: a.category?.name || 'Archived Category',
    categorySlug: a.category?.slug || '',
    score: a.score,
    totalQuestions: a.totalQuestions,
    percentage: a.percentage,
    passed: a.passed,
    timeTaken: a.timeTaken,
    completedAt: a.completedAt
  };
}

// GET /api/results — Admins see all completed attempts; ordinary users only see their own
router.get('/results', authenticate, async (req, res, next) => {
  try {
    const filter = { status: 'completed' };
    if (req.user.role !== 'admin') {
      filter.user = req.user._id;
    }
    if (req.query.categoryId && req.query.categoryId !== 'all') {
      if (!mongoose.Types.ObjectId.isValid(req.query.categoryId)) {
        return res.status(400).json({ message: 'Invalid categoryId filter.' });
      }
      filter.category = req.query.categoryId;
    }
    if (req.query.status === 'passed') filter.passed = true;
    if (req.query.status === 'failed') filter.passed = false;

    const attempts = await Attempt.find(filter)
      .populate('user', 'name email')
      .populate('category', 'name slug')
      .sort({ completedAt: -1 });

    let rows = attempts.map(formatAttemptRow);
    if (req.query.search && String(req.query.search).trim()) {
      const q = String(req.query.search).trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.userName.toLowerCase().includes(q) ||
          r.userEmail.toLowerCase().includes(q) ||
          r.categoryName.toLowerCase().includes(q)
      );
    }

    res.json({ results: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/results/:id — Owner or Admin only
router.get(
  '/results/:id',
  authenticate,
  [param('id').isMongoId().withMessage('Invalid result ID.')],
  handleValidation,
  async (req, res, next) => {
    try {
      const attempt = await Attempt.findOne({ _id: req.params.id, status: 'completed' })
        .populate('user', 'name email')
        .populate('category', 'name slug difficulty passPercentage');

      if (!attempt) {
        return res.status(404).json({ message: 'Quiz result not found.' });
      }

      const ownerId = attempt.user?._id ? attempt.user._id.toString() : attempt.user.toString();
      if (req.user.role !== 'admin' && ownerId !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Forbidden: you can only view your own quiz results.' });
      }

      const questionDocs = await Question.find({ _id: { $in: attempt.questionIds } }).select('+correctAnswer');
      const questionMap = new Map(questionDocs.map((q) => [q._id.toString(), q]));
      const answerMap = new Map(attempt.answers.map((ans) => [ans.question.toString(), ans]));

      const questions = attempt.questionIds
        .map((qObjId) => {
          const qId = qObjId.toString();
          const qDoc = questionMap.get(qId);
          if (!qDoc) return null;
          const ans = answerMap.get(qId);
          return {
            id: qId,
            questionText: qDoc.questionText,
            options: qDoc.options,
            correctAnswer: qDoc.correctAnswer,
            explanation: qDoc.explanation || '',
            selectedOption: ans ? ans.selectedOption : null,
            isCorrect: ans ? ans.isCorrect : false
          };
        })
        .filter(Boolean);

      res.json({
        attempt: {
          id: attempt._id.toString(),
          categoryId: attempt.category?._id ? attempt.category._id.toString() : null,
          score: attempt.score,
          totalQuestions: attempt.totalQuestions,
          percentage: attempt.percentage,
          passed: attempt.passed,
          timeTaken: attempt.timeTaken,
          completedAt: attempt.completedAt
        },
        category: attempt.category
          ? {
              id: attempt.category._id.toString(),
              name: attempt.category.name,
              slug: attempt.category.slug,
              difficulty: attempt.category.difficulty,
              passPercentage: attempt.category.passPercentage || 70
            }
          : { name: 'Archived Category', difficulty: 'General', passPercentage: 70 },
        userName: attempt.user?.name || 'Learner',
        questions
      });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/results/:id — Admin only
router.delete(
  '/results/:id',
  authenticate,
  requireRole('admin'),
  [param('id').isMongoId().withMessage('Invalid result ID.')],
  handleValidation,
  async (req, res, next) => {
    try {
      const deleted = await Attempt.findByIdAndDelete(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: 'Quiz result not found.' });
      }
      res.json({ message: 'Quiz result deleted successfully.' });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/history — Current user's own history + dashboard stats
router.get('/history', authenticate, async (req, res, next) => {
  try {
    const filter = { user: req.user._id, status: 'completed' };
    if (req.query.categoryId && req.query.categoryId !== 'all') {
      if (!mongoose.Types.ObjectId.isValid(req.query.categoryId)) {
        return res.status(400).json({ message: 'Invalid categoryId filter.' });
      }
      filter.category = req.query.categoryId;
    }
    if (req.query.status === 'passed') filter.passed = true;
    if (req.query.status === 'failed') filter.passed = false;

    const [attempts, stats] = await Promise.all([
      Attempt.find(filter)
        .populate('user', 'name email')
        .populate('category', 'name slug')
        .sort({ completedAt: -1 }),
      computeUserStats(req.user._id)
    ]);

    let rows = attempts.map(formatAttemptRow);
    if (req.query.search && String(req.query.search).trim()) {
      const q = String(req.query.search).trim().toLowerCase();
      rows = rows.filter((r) => r.categoryName.toLowerCase().includes(q));
    }

    res.json({
      history: rows,
      stats
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/leaderboard — Real aggregated rankings from MongoDB
router.get('/leaderboard', optionalAuth, async (req, res, next) => {
  try {
    const leaderboard = await computeLeaderboard({
      categoryId: req.query.categoryId,
      search: req.query.search
    });
    res.json({ leaderboard });
  } catch (err) {
    next(err);
  }
});

module.exports = {
  resultsRouter: router,
  computeLeaderboard,
  computeUserStats
};
