const express = require('express');
const mongoose = require('mongoose');
const { body } = require('express-validator');
const Category = require('../models/Category');
const Question = require('../models/Question');
const Attempt = require('../models/Attempt');
const { authenticate } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

const TIMER_GRACE_MS = 15000;

function shuffleArray(items) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

router.post(
  '/start',
  authenticate,
  [body('categoryId').trim().notEmpty().withMessage('Category identifier is required.')],
  handleValidation,
  async (req, res, next) => {
    try {
      const rawCat = String(req.body.categoryId).trim();
      const query = mongoose.Types.ObjectId.isValid(rawCat)
        ? { _id: rawCat, active: true }
        : { slug: rawCat.toLowerCase(), active: true };

      const category = await Category.findOne(query);
      if (!category) {
        return res.status(404).json({ message: 'Quiz category not found or inactive.' });
      }

      // Explicitly exclude correctAnswer and explanation before quiz submission
      const rawQuestions = await Question.find({ category: category._id }).select('questionText options');
      if (rawQuestions.length === 0) {
        return res.status(400).json({ message: 'This category does not have any questions yet.' });
      }

      const randomized = shuffleArray(rawQuestions);
      const timeLimitSeconds = (category.timeLimitMinutes || 15) * 60;
      const startedAt = new Date();
      const expiresAt = new Date(startedAt.getTime() + timeLimitSeconds * 1000);

      const attempt = await Attempt.create({
        user: req.user._id,
        category: category._id,
        questionIds: randomized.map((q) => q._id),
        totalQuestions: randomized.length,
        status: 'in_progress',
        startedAt,
        expiresAt
      });

      res.status(201).json({
        attemptId: attempt._id.toString(),
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        timeLimitSeconds,
        category: {
          id: category._id.toString(),
          name: category.name,
          slug: category.slug,
          subtitle: category.subtitle,
          difficulty: category.difficulty,
          timeLimitMinutes: category.timeLimitMinutes,
          passPercentage: category.passPercentage
        },
        questions: randomized.map((q) => ({
          id: q._id.toString(),
          questionText: q.questionText,
          options: q.options
        }))
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/submit',
  authenticate,
  [
    body('attemptId').isMongoId().withMessage('Valid attemptId is required.'),
    body('answers').custom((val) => {
      if (Array.isArray(val)) return true;
      if (val && typeof val === 'object') return true;
      throw new Error('Answers must be an object map or array.');
    })
  ],
  handleValidation,
  async (req, res, next) => {
    try {
      const { attemptId, answers } = req.body;
      const attempt = await Attempt.findById(attemptId).populate('category');
      if (!attempt) {
        return res.status(404).json({ message: 'Quiz attempt not found.' });
      }

      if (attempt.user.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Forbidden: you can only submit your own quiz attempt.' });
      }

      if (attempt.status === 'completed') {
        return res.status(409).json({ message: 'This quiz attempt has already been submitted.' });
      }

      const now = new Date();
      if (now.getTime() > attempt.expiresAt.getTime() + TIMER_GRACE_MS) {
        return res.status(400).json({ message: 'Quiz time limit has expired. Submission rejected.' });
      }

      // Normalize answers into a map { questionIdStr: selectedOptionIndex }
      const answerMap = new Map();
      if (Array.isArray(answers)) {
        for (const item of answers) {
          if (!item || typeof item.questionId !== 'string') {
            return res.status(400).json({ message: 'Each answer entry must include a valid questionId.' });
          }
          answerMap.set(item.questionId, item.selectedOption);
        }
      } else {
        for (const [qId, opt] of Object.entries(answers)) {
          answerMap.set(qId, opt);
        }
      }

      const allowedSet = new Set(attempt.questionIds.map((id) => id.toString()));
      for (const [qId, opt] of answerMap.entries()) {
        if (!mongoose.Types.ObjectId.isValid(qId) || !allowedSet.has(qId)) {
          return res.status(400).json({ message: `Invalid question ID submitted: ${qId}` });
        }
        if (opt !== null && opt !== undefined) {
          if (!Number.isInteger(opt) || opt < 0 || opt > 3) {
            return res.status(400).json({ message: `Invalid answer option index for question ${qId}` });
          }
        }
      }

      const questionDocs = await Question.find({ _id: { $in: attempt.questionIds } }).select('+correctAnswer');
      const questionById = new Map(questionDocs.map((q) => [q._id.toString(), q]));

      let score = 0;
      const gradedAnswers = [];
      const reviewQuestions = [];

      for (const qObjId of attempt.questionIds) {
        const qId = qObjId.toString();
        const qDoc = questionById.get(qId);
        if (!qDoc) continue;
        const selected = answerMap.has(qId) && answerMap.get(qId) !== undefined ? answerMap.get(qId) : null;
        const isCorrect = selected !== null && selected === qDoc.correctAnswer;
        if (isCorrect) score += 1;

        gradedAnswers.push({
          question: qDoc._id,
          selectedOption: selected,
          isCorrect
        });

        reviewQuestions.push({
          id: qId,
          questionText: qDoc.questionText,
          options: qDoc.options,
          correctAnswer: qDoc.correctAnswer,
          explanation: qDoc.explanation || '',
          selectedOption: selected,
          isCorrect
        });
      }

      const totalQuestions = attempt.questionIds.length;
      const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
      const passMark = attempt.category?.passPercentage || 70;
      const passed = percentage >= passMark;

      // Compute elapsed time strictly from server timestamps, capped to the category limit
      const maxSeconds = Math.max(1, Math.round((attempt.expiresAt.getTime() - attempt.startedAt.getTime()) / 1000));
      const elapsedSeconds = Math.round((now.getTime() - attempt.startedAt.getTime()) / 1000);
      const timeTaken = Math.min(maxSeconds, Math.max(1, elapsedSeconds));

      // Atomic conditional update guarantees the same attempt cannot be submitted twice concurrently
      const updated = await Attempt.findOneAndUpdate(
        { _id: attempt._id, status: 'in_progress' },
        {
          $set: {
            answers: gradedAnswers,
            score,
            totalQuestions,
            percentage,
            passed,
            timeTaken,
            status: 'completed',
            completedAt: now
          }
        },
        { new: true }
      );

      if (!updated) {
        return res.status(409).json({ message: 'This quiz attempt has already been submitted.' });
      }

      res.json({
        attempt: {
          id: updated._id.toString(),
          categoryId: attempt.category._id.toString(),
          score: updated.score,
          totalQuestions: updated.totalQuestions,
          percentage: updated.percentage,
          passed: updated.passed,
          timeTaken: updated.timeTaken,
          completedAt: updated.completedAt
        },
        category: {
          id: attempt.category._id.toString(),
          name: attempt.category.name,
          slug: attempt.category.slug,
          difficulty: attempt.category.difficulty,
          passPercentage: passMark
        },
        questions: reviewQuestions
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
