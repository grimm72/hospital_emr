require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const connectPgSimple = require('connect-pg-simple');
const { pool } = require('./db');
const requireAuth = require('./middleware/auth');

const app = express();
const PgSessionStore = connectPgSimple(session);

app.use(express.json({ limit: '100kb' }));

app.use(session({
  store: new PgSessionStore({ pool, tableName: 'session', createTableIfMissing: true }),
  secret: process.env.SESSION_SECRET || 'dev-only-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000 }
}));

// Front end
app.use(express.static(path.join(__dirname, '..', 'public')));

// API
app.use('/api/auth', require('./routes/auth'));
app.use('/api/dashboard', requireAuth, require('./routes/dashboard'));
app.use('/api/patients', requireAuth, require('./routes/patients'));
app.use('/api/appointments', requireAuth, require('./routes/appointments'));
app.use('/api/prescriptions', requireAuth, require('./routes/prescriptions'));
app.use('/api/labs', requireAuth, require('./routes/labs'));

app.use('/api/users', requireAuth, require('./routes/users'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Error handler: turns errors into JSON responses
app.use((err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message;
  if (err.code === '23505') { status = 409; message = 'That record already exists'; }
  if (err.code === '23503') { status = 400; message = 'Related record not found'; }
  if (status >= 500) {
    console.error(err);
    message = 'Something went wrong on the server';
  }
  res.status(status).json({ error: message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`MediCare EMR running at http://localhost:${PORT}`);
});
