const express = require('express');
const { query } = require('../db');
const { asyncHandler, HttpError, toId, clean, required, dateRequired, timeRequired } = require('../utils');

const router = express.Router();

const STATUSES = ['Scheduled', 'Completed', 'Cancelled', 'No-show'];
const APPT_SELECT = `SELECT a.id, a.patient_id AS "patientId", p.full_name AS "patientName",
  a.doctor_name AS doctor, a.appt_date::text AS date, to_char(a.appt_time, 'HH24:MI') AS time,
  a.reason, a.status
  FROM appointments a JOIN patients p ON p.id = a.patient_id`;

// List appointments (optional ?date=YYYY-MM-DD)
router.get('/', asyncHandler(async (req, res) => {
  const date = req.query.date && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : null;
  const { rows } = await query(
    `${APPT_SELECT}
     WHERE ($1::date IS NULL OR a.appt_date = $1::date)
     ORDER BY a.appt_date, a.appt_time, a.id`,
    [date]
  );
  res.json({ appointments: rows });
}));

// Book an appointment
router.post('/', asyncHandler(async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `INSERT INTO appointments (patient_id, doctor_name, appt_date, appt_time, reason)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [
      toId(b.patientId),
      required(b.doctor, 'Doctor'),
      dateRequired(b.date, 'Date'),
      timeRequired(b.time, 'Time'),
      clean(b.reason) || 'General visit'
    ]
  );
  res.status(201).json({ id: rows[0].id });
}));

// Change appointment status
router.patch('/:id', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const status = req.body.status;
  if (!STATUSES.includes(status)) throw HttpError(400, 'Invalid status');
  const { rows } = await query(
    'UPDATE appointments SET status = $2 WHERE id = $1 RETURNING id, status', [id, status]
  );
  if (!rows.length) throw HttpError(404, 'Appointment not found');
  res.json({ appointment: rows[0] });
}));

module.exports = router;
