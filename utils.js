// Shared helpers for route handlers.

// Lets async route handlers pass errors to Express's error handler.
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

function HttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Turns a value into a positive integer id, or throws 400.
function toId(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw HttpError(400, 'Invalid id');
  return n;
}

// Trims a value. Returns null for empty input.
function clean(value) {
  const s = typeof value === 'string' ? value.trim() : (value == null ? '' : String(value).trim());
  return s === '' ? null : s;
}

function required(value, label) {
  const s = clean(value);
  if (!s) throw HttpError(400, `${label} is required`);
  return s;
}

function dateOrNull(value, label) {
  const s = clean(value);
  if (s === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw HttpError(400, `${label} must be a date (YYYY-MM-DD)`);
  return s;
}

function dateRequired(value, label) {
  const s = dateOrNull(value, label);
  if (!s) throw HttpError(400, `${label} is required`);
  return s;
}

function timeRequired(value, label) {
  const s = required(value, label);
  if (!/^\d{2}:\d{2}$/.test(s)) throw HttpError(400, `${label} must be a time (HH:MM)`);
  return s;
}

module.exports = { asyncHandler, HttpError, toId, clean, required, dateOrNull, dateRequired, timeRequired };
