const express = require('express');
const mongoose = require('mongoose');
const { body, param } = require('express-validator');
const Question = require('../models/Question');
const Category = require('../models/Category');
const { authenticate, requireRole } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

function formatQuestionAdmin(q) {
  return {
    id: q._id.toString(),
    categoryId: q.category?._id ? q.category._id.toString() : q.category.toString(),
    categoryName: q.category?.name || 'Uncategorized',
    questionText: q.questionText,
    options: q.options,
    correctAnswer: q.correctAnswer,
    explanation: q.explanation || '',
    createdAt: q.createdAt
  };
}

// Admin-only question bank endpoints so ordinary users cannot access correct answers before quiz submission
router.get('/', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.categoryId && req.query.categoryId !== 'all') {
      if (!mongoose.Types.ObjectId.isValid(req.query.categoryId)) {
        return res.status(400).json({ message: 'Invalid categoryId filter.' });
      }
      filter.category = req.query.categoryId;
    }
    if (req.query.search && String(req.query.search).trim()) {
      const regex = new RegExp(String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.questionText = regex;
    }

    const questions = await Question.find(filter)
      .select('+correctAnswer')
      .populate('category', 'name')
      .sort({ createdAt: -1 });

    res.json({
      questions: questions.map(formatQuestionAdmin)
    });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/:id',
  authenticate,
  requireRole('admin'),
  [param('id').isMongoId().withMessage('Invalid question ID.')],
  handleValidation,
  async (req, res, next) => {
    try {
      const question = await Question.findById(req.params.id)
        .select('+correctAnswer')
        .populate('category', 'name');
      if (!question) {
        return res.status(404).json({ message: 'Question not found.' });
      }
      res.json({ question: formatQuestionAdmin(question) });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  authenticate,
  requireRole('admin'),
  [
    body('categoryId').isMongoId().withMessage('Valid categoryId is required.'),
    body('questionText').trim().isLength({ min: 5, max: 600 }).withMessage('Question prompt must be at least 5 characters.'),
    body('options').isArray({ min: 4, max: 4 }).withMessage('Exactly 4 options are required.'),
    body('options.*').trim().notEmpty().withMessage('All 4 options must be non-empty.'),
    body('correctAnswer').isInt({ min: 0, max: 3 }).withMessage('Correct answer index must be between 0 and 3.'),
    body('explanation').optional().trim().isLength({ max: 600 }).withMessage('Explanation cannot exceed 600 characters.')
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { categoryId, questionText, options, correctAnswer, explanation } = req.body;
      const category = await Category.findById(categoryId);
      if (!category) {
        return res.status(404).json({ message: 'Target category not found.' });
      }

      const question = await Question.create({
        category: category._id,
        questionText,
        options: options.map((o) => String(o).trim()),
        correctAnswer: Number(correctAnswer),
        explanation: explanation || ''
      });
      await question.populate('category', 'name');

      res.status(201).json({ question: formatQuestionAdmin(question) });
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
    param('id').isMongoId().withMessage('Invalid question ID.'),
    body('categoryId').isMongoId().withMessage('Valid categoryId is required.'),
    body('questionText').trim().isLength({ min: 5, max: 600 }).withMessage('Question prompt must be at least 5 characters.'),
    body('options').isArray({ min: 4, max: 4 }).withMessage('Exactly 4 options are required.'),
    body('options.*').trim().notEmpty().withMessage('All 4 options must be non-empty.'),
    body('correctAnswer').isInt({ min: 0, max: 3 }).withMessage('Correct answer index must be between 0 and 3.'),
    body('explanation').optional().trim().isLength({ max: 600 }).withMessage('Explanation cannot exceed 600 characters.')
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const question = await Question.findById(req.params.id).select('+correctAnswer');
      if (!question) {
        return res.status(404).json({ message: 'Question not found.' });
      }

      const { categoryId, questionText, options, correctAnswer, explanation } = req.body;
      const category = await Category.findById(categoryId);
      if (!category) {
        return res.status(404).json({ message: 'Target category not found.' });
      }

      question.category = category._id;
      question.questionText = questionText;
      question.options = options.map((o) => String(o).trim());
      question.correctAnswer = Number(correctAnswer);
      question.explanation = explanation || '';
      await question.save();
      await question.populate('category', 'name');

      res.json({ question: formatQuestionAdmin(question) });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  [param('id').isMongoId().withMessage('Invalid question ID.')],
  handleValidation,
  async (req, res, next) => {
    try {
      const deleted = await Question.findByIdAndDelete(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: 'Question not found.' });
      }
      res.json({ message: 'Question deleted successfully.' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
