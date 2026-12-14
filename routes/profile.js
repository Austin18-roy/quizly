const express = require('express');
const { body } = require('express-validator');
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');
const { computeUserStats } = require('./results');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const stats = await computeUserStats(req.user._id);
    res.json({
      user: req.user.toSafeJSON(),
      stats
    });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/',
  authenticate,
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Full name must be between 2 and 80 characters.'),
    body('email').trim().isEmail().withMessage('Please provide a valid email address.').normalizeEmail(),
    body('bio').optional().trim().isLength({ max: 400 }).withMessage('Bio cannot exceed 400 characters.')
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { name, email, bio } = req.body;
      const normalized = email.toLowerCase();
      const taken = await User.findOne({ _id: { $ne: req.user._id }, email: normalized });
      if (taken) {
        return res.status(409).json({ message: 'That email address is already registered to another account.' });
      }

      req.user.name = name;
      req.user.email = normalized;
      if (bio !== undefined) req.user.bio = bio;
      await req.user.save();

      res.json({ user: req.user.toSafeJSON() });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/password',
  authenticate,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required.'),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters long.')
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = await User.findById(req.user._id).select('+password');
      if (!user) {
        return res.status(404).json({ message: 'Account not found.' });
      }
      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
      }

      user.password = newPassword;
      await user.save();

      res.json({ message: 'Password updated successfully.' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
