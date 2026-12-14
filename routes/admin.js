const express = require('express');
const { param } = require('express-validator');
const User = require('../models/User');
const Category = require('../models/Category');
const Question = require('../models/Question');
const Attempt = require('../models/Attempt');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, requireRole('admin'));

router.get('/stats', async (req, res, next) => {
  try {
    const [totalUsers, totalCategories, totalQuestions, attemptAgg] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      Category.countDocuments(),
      Question.countDocuments(),
      Attempt.aggregate([
        { $match: { status: 'completed' } },
        {
          $group: {
            _id: null,
            totalAttempts: { $sum: 1 },
            avgScore: { $avg: '$percentage' },
            passCount: { $sum: { $cond: ['$passed', 1, 0] } }
          }
        }
      ])
    ]);

    const agg = attemptAgg[0] || { totalAttempts: 0, avgScore: 0, passCount: 0 };
    const passRate = agg.totalAttempts > 0 ? Math.round((agg.passCount / agg.totalAttempts) * 100) : 0;

    res.json({
      stats: {
        totalUsers,
        totalCategories,
        totalQuestions,
        totalAttempts: agg.totalAttempts,
        avgScore: Math.round(agg.avgScore || 0),
        passRate
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.role && req.query.role !== 'all') {
      filter.role = req.query.role;
    }
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const [users, attemptStats] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }),
      Attempt.aggregate([
        { $match: { status: 'completed' } },
        {
          $group: {
            _id: '$user',
            attemptsCount: { $sum: 1 },
            averageScore: { $avg: '$percentage' }
          }
        }
      ])
    ]);

    const statMap = new Map(
      attemptStats.map((s) => [
        s._id.toString(),
        {
          attemptsCount: s.attemptsCount,
          averageScore: Math.round(s.averageScore || 0)
        }
      ])
    );

    res.json({
      users: users.map((u) => {
        const s = statMap.get(u._id.toString()) || { attemptsCount: 0, averageScore: 0 };
        return Object.assign(u.toSafeJSON(), s);
      })
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/users/:id/status',
  [param('id').isMongoId().withMessage('Invalid user ID.')],
  handleValidation,
  async (req, res, next) => {
    try {
      const user = await User.findById(req.params.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found.' });
      }
      if (user.role === 'admin') {
        return res.status(400).json({ message: 'Administrator accounts cannot be suspended.' });
      }

      user.status = user.status === 'suspended' ? 'active' : 'suspended';
      await user.save();

      res.json({ user: user.toSafeJSON() });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
