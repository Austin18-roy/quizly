const mongoose = require('mongoose');

const attemptAnswerSchema = new mongoose.Schema(
  {
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true
    },
    selectedOption: {
      type: Number,
      min: 0,
      max: 3,
      default: null
    },
    isCorrect: {
      type: Boolean,
      default: false
    }
  },
  { _id: false }
);

const attemptSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true
    },
    questionIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question',
        required: true
      }
    ],
    answers: {
      type: [attemptAnswerSchema],
      default: []
    },
    score: {
      type: Number,
      default: 0,
      min: 0
    },
    totalQuestions: {
      type: Number,
      required: true,
      min: 1
    },
    percentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    passed: {
      type: Boolean,
      default: false
    },
    status: {
      type: String,
      enum: ['in_progress', 'completed'],
      default: 'in_progress',
      index: true
    },
    startedAt: {
      type: Date,
      default: Date.now,
      required: true
    },
    expiresAt: {
      type: Date,
      required: true
    },
    timeTaken: {
      type: Number,
      default: 0,
      min: 0
    },
    completedAt: {
      type: Date,
      default: null
    }
  },
  {
    versionKey: false
  }
);

module.exports = mongoose.model('Attempt', attemptSchema);
