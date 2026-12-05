const express = require('express');
const bcrypt = require('bcryptjs');
const { query } = require('../db');
const { asyncHandler, HttpError, required, clean, toId } = require('../utils');
const requireAdmin = require('../middleware/admin');

const router = express.Router();

const USERNAME_RE = /^[a-z0-9._]{3,20}$/;
const ROLES = ['Doctor', 'Nurse', 'Administrator'];
const WARDS = ['Emergency', 'ICU', 'Maternity', 'Pediatrics', 'Surgery', 'General Ward', 'Outpatient'];

// Password rule: 7+ characters, with at least 1 capital, 1 small letter and 1 symbol
function passwordProblem(pw) {
  if (pw.length < 7) return 'Password must be at least 7 characters';
  if (!/[A-Z]/.test(pw)) return 'Password needs at least 1 capital letter';
  if (!/[a-z]/.test(pw)) return 'Password needs at least 1 small letter';
  if (!/[^A-Za-z0-9]/.test(pw)) return 'Password needs at least 1 symbol (e.g. ! @ # $ %)';
  return '';
}

// Doctor list for the appointment form (any signed-in user)
router.get('/doctors', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT id, full_name AS "fullName", ward FROM users WHERE role = 'Doctor' ORDER BY full_name`
  );
  res.json({ doctors: rows });
}));

// All staff accounts (administrators only)
router.get('/', requireAdmin, asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT id, username, full_name AS "fullName", role, ward, is_admin AS "isAdmin"
     FROM users ORDER BY full_name`
  );
  res.json({ users: rows });
}));

// Create a staff account (administrators only)
router.post('/', requireAdmin, asyncHandler(async (req, res) => {
  const b = req.body;
  const fullName = required(b.fullName, 'Full name');
  const username = required(b.username, 'Username').toLowerCase();
  if (!USERNAME_RE.test(username)) {
    throw HttpError(400, 'Username: 3–20 letters, numbers, dots or underscores');
  }
  const role = ROLES.includes(b.role) ? b.role : null;
  if (!role) throw HttpError(400, 'Choose a role');
  const ward = role === 'Administrator' ? null : clean(b.ward);
  if (role !== 'Administrator' && !WARDS.includes(ward)) throw HttpError(400, 'Choose a ward');

  const password = String(b.password || '');
  const problem = passwordProblem(password);
  if (problem) throw HttpError(400, problem);

  const exists = await query('SELECT 1 FROM users WHERE username = $1', [username]);
  if (exists.rowCount) throw HttpError(409, 'That username is already taken');

  const hash = await bcrypt.hash(password, 12);
  const { rows } = await query(
    `INSERT INTO users (username, full_name, role, ward, password_hash, is_admin)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, username, full_name AS "fullName", role, ward, is_admin AS "isAdmin"`,
    [username, fullName, role, ward, hash, role === 'Administrator']
  );
  res.status(201).json({ user: rows[0] });
}));

// Sign an account out everywhere by ending all its sessions (administrators only)
router.post('/:id/signout', requireAdmin, asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  await query(`DELETE FROM session WHERE sess->>'userId' = $1`, [String(id)]);
  res.json({ ok: true });
}));

// Delete a staff account (administrators only)
router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  if (id === req.session.userId) throw HttpError(400, 'You cannot delete your own account');
  const { rows } = await query('SELECT is_admin FROM users WHERE id = $1', [id]);
  if (!rows.length) throw HttpError(404, 'Account not found');
  if (rows[0].is_admin) {
    const { rows: others } = await query('SELECT COUNT(*)::int AS n FROM users WHERE is_admin AND id <> $1', [id]);
    if (others[0].n === 0) throw HttpError(400, 'At least one administrator must remain');
  }
  await query('DELETE FROM users WHERE id = $1', [id]);
  await query(`DELETE FROM session WHERE sess->>'userId' = $1`, [String(id)]);
  res.json({ ok: true });
}));

module.exports = router;
