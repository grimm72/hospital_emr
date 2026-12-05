const { query } = require('../db');

// Only administrators may pass. Checks the database on every request.
module.exports = async function requireAdmin(req, res, next) {
  try {
    const { rows } = await query('SELECT is_admin FROM users WHERE id = $1', [req.session.userId]);
    if (rows.length && rows[0].is_admin) return next();
    return res.status(403).json({ error: 'Administrators only' });
  } catch (err) {
    next(err);
  }
};
