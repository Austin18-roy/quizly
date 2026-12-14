require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');

const authRoutes = require('./routes/auth');
const categoryRoutes = require('./routes/categories');
const questionRoutes = require('./routes/questions');
const quizRoutes = require('./routes/quiz');
const { resultsRouter } = require('./routes/results');
const profileRoutes = require('./routes/profile');
const adminRoutes = require('./routes/admin');

function createApp() {
  const app = express();

  const corsOrigin = process.env.CORS_ORIGIN;
  app.use(
    cors({
      origin: corsOrigin ? corsOrigin.split(',').map((o) => o.trim()) : true,
      credentials: false
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'QUIZLY API', dbState: mongoose.connection.readyState });
  });

  // Ensure MongoDB is connected before handling API requests (for serverless cold starts)
  app.use('/api', async (req, res, next) => {
    if (mongoose.connection.readyState === 1) {
      return next();
    }
    try {
      await connectDB();
      next();
    } catch (err) {
      next(err);
    }
  });

  // REST API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/questions', questionRoutes);
  app.use('/api/quiz', quizRoutes);
  app.use('/api', resultsRouter);
  app.use('/api/profile', profileRoutes);
  app.use('/api/admin', adminRoutes);

  // Unknown API routes return JSON 404
  app.use('/api', (req, res) => {
    res.status(404).json({ message: `API endpoint not found: ${req.method} ${req.originalUrl}` });
  });

  // Static frontend assets
  const publicDir = path.join(__dirname, 'public');
  app.use(express.static(publicDir));

  // Global error handler
  app.use((err, req, res, next) => {
    if (err.name === 'ValidationError') {
      const firstErr = Object.values(err.errors)[0];
      return res.status(400).json({ message: firstErr ? firstErr.message : 'Validation failed.' });
    }
    if (err.code === 11000) {
      return res.status(409).json({ message: 'A record with that unique value already exists.' });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Invalid JSON request payload.' });
    }
    console.error('Unhandled server error:', err);
    res.status(err.status || 500).json({
      message: err.status && err.status < 500 ? err.message : 'Internal server error.'
    });
  });

  return app;
}

const app = createApp();
app.createApp = createApp;

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`QUIZLY server running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to connect to MongoDB:', err.message);
      process.exit(1);
    });
}

module.exports = app;
