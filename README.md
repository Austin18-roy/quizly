# QUIZLY — Online Quiz System

A full-stack Online Quiz System built with **HTML5**, **CSS3**, **Vanilla JavaScript**, **Node.js**, **Express.js**, and **MongoDB (Mongoose)**.

## Project Structure

```text
QUIZLY/
  config/
    db.js
    seed.js
  middleware/
    auth.js
    validate.js
  models/
    Attempt.js
    Category.js
    Question.js
    User.js
  public/
    admin-categories.html
    admin-dashboard.html
    admin-login.html
    admin-questions.html
    admin-results.html
    admin-users.html
    categories.html
    dashboard.html
    history.html
    index.html
    leaderboard.html
    login.html
    profile.html
    quiz.html
    register.html
    results.html
    css/
      style.css
    js/
      admin.js
      app.js
      auth.js
      dashboard.js
      quiz.js
  routes/
    admin.js
    auth.js
    categories.js
    profile.js
    questions.js
    quiz.js
    results.js
  tests/
    api.test.js
  .env.example
  .gitignore
  package.json
  README.md
  server.js
```

## Installation

1. Ensure **Node.js v18+** and **npm** are installed.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create your environment file from `.env.example`:
   ```bash
   cp .env.example .env
   ```

## Environment Variables

Configure `.env` with your values:

```env
PORT=5000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/quizly?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret_string
JWT_EXPIRES_IN=7d
ADMIN_NAME=Alex Morgan
ADMIN_EMAIL=admin@quizly.io
ADMIN_PASSWORD=ChangeThisAdminPassword123!
```

## MongoDB Atlas Free Tier Setup

1. Create a free account at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and deploy a free **M0** cluster.
2. Under **Database Access**, create a database user with read/write permissions.
3. Under **Network Access**, add your IP address (or `0.0.0.0/0` for development).
4. Click **Connect -> Drivers**, copy the `mongodb+srv://...` connection string, and paste it into `MONGODB_URI` in `.env`.

## Admin Account & Seed Data Setup

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env`, then run:

```bash
npm run seed
```

This creates:
- 1 administrator account (from your environment variables)
- 6 quiz categories (`Web Fundamentals`, `SQL & Data Modeling`, `System Architecture`, `UI/UX Design Systems`, `JavaScript & Async`, `Data Structures`)
- 60 questions (10 per category) with explanations

## Running the Project

- **Development mode (with nodemon):**
  ```bash
  npm run dev
  ```
- **Production mode:**
  ```bash
  npm start
  ```
- **Automated integration tests (in-memory MongoDB):**
  ```bash
  npm test
  ```

Open `http://localhost:5000` in your browser.

## REST API Endpoints

### Auth
- `POST /api/auth/register` — Register a student account
- `POST /api/auth/login` — Student login
- `POST /api/auth/admin/login` — Administrator login
- `GET /api/auth/me` — Get current authenticated user

### Categories
- `GET /api/categories` — List active categories (admins can pass `?includeInactive=true`)
- `GET /api/categories/:id` — Get category by ID or slug
- `POST /api/categories` — Create category *(Admin)*
- `PUT /api/categories/:id` — Update category *(Admin)*
- `DELETE /api/categories/:id` — Delete category and its questions *(Admin)*

### Questions
- `GET /api/questions` — List questions with optional `?categoryId=` and `?search=` *(Admin)*
- `GET /api/questions/:id` — Get single question *(Admin)*
- `POST /api/questions` — Create question *(Admin)*
- `PUT /api/questions/:id` — Update question *(Admin)*
- `DELETE /api/questions/:id` — Delete question *(Admin)*

### Quiz System
- `POST /api/quiz/start` — Start a timed quiz session (randomized questions, no answers exposed)
- `POST /api/quiz/submit` — Submit answers, validate server timer & single submission, grade and store attempt

### Results, History & Leaderboard
- `GET /api/results` — Get user's own results (or all results for Admin)
- `GET /api/results/:id` — Get graded attempt breakdown (Owner or Admin)
- `DELETE /api/results/:id` — Delete attempt record *(Admin)*
- `GET /api/history` — Get current user's quiz history and summary stats
- `GET /api/leaderboard` — Get real aggregated rankings

### Profile & Admin Management
- `GET /api/profile` — Get profile and stats
- `PUT /api/profile` — Update name, email, and bio
- `PUT /api/profile/password` — Change password
- `GET /api/admin/stats` — Platform-wide KPIs *(Admin)*
- `GET /api/admin/users` — List registered users *(Admin)*
- `PATCH /api/admin/users/:id/status` — Suspend or reactivate a student account *(Admin)*
