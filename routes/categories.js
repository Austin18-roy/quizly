const express = require('express');
const mongoose = require('mongoose');
const { body, param } = require('express-validator');
const Category = require('../models/Category');
const Question = require('../models/Question');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

function formatCategory(cat, questionCount = 0) {
  return {
    id: cat._id.toString(),
    name: cat.name,
    slug: cat.slug,
    subtitle: cat.subtitle,
    description: cat.description,
    difficulty: cat.difficulty,
    icon: cat.icon,
    timeLimitMinutes: cat.timeLimitMinutes,
    passPercentage: cat.passPercentage,
    active: cat.active,
    questionCount,
    createdAt: cat.createdAt
  };
}

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const includeInactive = req.user?.role === 'admin' && req.query.includeInactive === 'true';
    const filter = {};
    if (!includeInactive) {
      filter.active = true;
    }
    if (req.query.difficulty && req.query.difficulty !== 'all') {
      filter.difficulty = req.query.difficulty;
    }
    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { description: regex }, { subtitle: regex }];
    }

    const [categories, counts] = await Promise.all([
      Category.find(filter).sort({ createdAt: 1 }),
      Question.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }])
    ]);

    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
    res.json({
      categories: categories.map((c) => formatCategory(c, countMap.get(c._id.toString()) || 0))
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const raw = req.params.id;
    const query = mongoose.Types.ObjectId.isValid(raw) ? { _id: raw } : { slug: raw.toLowerCase() };
    const category = await Category.findOne(query);
    if (!category || (!category.active && req.user?.role !== 'admin')) {
      return res.status(404).json({ message: 'Category not found.' });
    }
    const questionCount = await Question.countDocuments({ category: category._id });
    res.json({ category: formatCategory(category, questionCount) });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate,
  requireRole('admin'),
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Category name must be between 2 and 80 characters.'),
    body('description').trim().isLength({ min: 8, max: 300 }).withMessage('Description must be between 8 and 300 characters.'),
    body('difficulty').optional().isIn(['Beginner', 'Intermediate', 'Advanced', 'All Levels']).withMessage('Invalid difficulty level.'),
    body('timeLimitMinutes').optional().isInt({ min: 1, max: 180 }).withMessage('Time limit must be between 1 and 180 minutes.'),
    body('passPercentage').optional().isInt({ min: 10, max: 100 }).withMessage('Passing percentage must be between 10 and 100.')
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { name, subtitle, description, difficulty, icon, timeLimitMinutes, passPercentage, active } = req.body;
      const dup = await Category.findOne({ name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
      if (dup) {
        return res.status(409).json({ message: 'A category with this name already exists.' });
      }

      const category = await Category.create({
        name,
        subtitle: subtitle || 'General',
        description,
        difficulty: difficulty || 'Beginner',
        icon: icon || 'quiz',
        timeLimitMinutes: timeLimitMinutes ? Number(timeLimitMinutes) : 15,
        passPercentage: passPercentage ? Number(passPercentage) : 70,
        active: typeof active === 'boolean' ? active : true
      });

      res.status(201).json({ category: formatCategory(category, 0) });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id',
  authenticate,
  requireRole('admin'),
  [
    param('id').isMongoId().withMessage('Invalid category ID.'),
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Category name must be between 2 and 80 characters.'),
    body('description').trim().isLength({ min: 8, max: 300 }).withMessage('Description must be between 8 and 300 characters.'),
    body('difficulty').optional().isIn(['Beginner', 'Intermediate', 'Advanced', 'All Levels']).withMessage('Invalid difficulty level.'),
    body('timeLimitMinutes').optional().isInt({ min: 1, max: 180 }).withMessage('Time limit must be between 1 and 180 minutes.'),
    body('passPercentage').optional().isInt({ min: 10, max: 100 }).withMessage('Passing percentage must be between 10 and 100.')
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const category = await Category.findById(req.params.id);
      if (!category) {
        return res.status(404).json({ message: 'Category not found.' });
      }

      const { name, subtitle, description, difficulty, icon, timeLimitMinutes, passPercentage, active } = req.body;
      const dup = await Category.findOne({
        _id: { $ne: category._id },
        name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
      });
      if (dup) {
        return res.status(409).json({ message: 'Another category already uses this name.' });
      }

      category.name = name;
      if (subtitle !== undefined) category.subtitle = subtitle || 'General';
      category.description = description;
      if (difficulty !== undefined) category.difficulty = difficulty;
      if (icon !== undefined) category.icon = icon;
      if (timeLimitMinutes !== undefined) category.timeLimitMinutes = Number(timeLimitMinutes);
      if (passPercentage !== undefined) category.passPercentage = Number(passPercentage);
      if (typeof active === 'boolean') category.active = active;

      await category.save();
      const questionCount = await Question.countDocuments({ category: category._id });
      res.json({ category: formatCategory(category, questionCount) });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  [param('id').isMongoId().withMessage('Invalid category ID.')],
  handleValidation,
  async (req, res, next) => {
    try {
      const category = await Category.findByIdAndDelete(req.params.id);
      if (!category) {
        return res.status(404).json({ message: 'Category not found.' });
      }
      await Question.deleteMany({ category: category._id });
      res.json({ message: 'Category and its questions deleted successfully.' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
