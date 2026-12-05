const express = require('express');
const { query } = require('../db');
const { asyncHandler, HttpError, toId, clean, required, dateOrNull } = require('../utils');
const requireAdmin = require('../middleware/admin');

const router = express.Router();

const PATIENT_COLUMNS = `id, full_name AS "fullName", dob::text AS dob, gender, phone,
  blood_type AS "bloodType", allergies, conditions, bp, heart_rate AS "heartRate",
  temperature, spo2, weight`;

// Converts a vital sign to a number, or null when left blank
function numberOrNull(value, label) {
  if (clean(value) === null) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) throw HttpError(400, `${label} must be a number`);
  return n;
}

// List patients (optional search by name or phone: ?q=)
router.get('/', asyncHandler(async (req, res) => {
  const search = `%${String(req.query.q || '').trim()}%`;
  const { rows } = await query(
    `SELECT ${PATIENT_COLUMNS} FROM patients
     WHERE full_name ILIKE $1 OR phone ILIKE $1
     ORDER BY full_name`,
    [search]
  );
  res.json({ patients: rows });
}));

// Register a patient
router.post('/', asyncHandler(async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `INSERT INTO patients (full_name, dob, gender, phone, blood_type, allergies, conditions)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, full_name AS "fullName"`,
    [
      required(b.fullName, 'Patient name'),
      dateOrNull(b.dob, 'Date of birth'),
      clean(b.gender),
      clean(b.phone),
      clean(b.bloodType),
      clean(b.allergies) || 'None',
      clean(b.conditions)
    ]
  );
  res.status(201).json({ patient: rows[0] });
}));

// Patient record with notes, prescriptions, labs and appointments
router.get('/:id', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const patient = await query(`SELECT ${PATIENT_COLUMNS} FROM patients WHERE id = $1`, [id]);
  if (!patient.rowCount) throw HttpError(404, 'Patient not found');

  const [notes, prescriptions, labs, appointments] = await Promise.all([
    query(`SELECT id, author, note_text AS text, created_at::date::text AS date
           FROM clinical_notes WHERE patient_id = $1 ORDER BY created_at DESC, id DESC`, [id]),
    query(`SELECT id, medication AS med, dose, frequency AS freq, status, prescribed_on::text AS date
           FROM prescriptions WHERE patient_id = $1 ORDER BY prescribed_on DESC, id DESC`, [id]),
    query(`SELECT id, test_name AS test, result_value AS result, unit,
                  reference_range AS "range", flag, collected_on::text AS date
           FROM lab_results WHERE patient_id = $1 ORDER BY collected_on DESC, id DESC`, [id]),
    query(`SELECT id, doctor_name AS doctor, appt_date::text AS date,
                  to_char(appt_time, 'HH24:MI') AS time, reason, status
           FROM appointments WHERE patient_id = $1 ORDER BY appt_date, appt_time`, [id])
  ]);

  res.json({
    patient: patient.rows[0],
    notes: notes.rows,
    prescriptions: prescriptions.rows,
    labs: labs.rows,
    appointments: appointments.rows
  });
}));

// Update vitals (blank fields keep their current value)
router.put('/:id/vitals', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const b = req.body;
  const { rows } = await query(
    `UPDATE patients SET
       bp          = COALESCE($2, bp),
       heart_rate  = COALESCE($3, heart_rate),
       temperature = COALESCE($4, temperature),
       spo2        = COALESCE($5, spo2),
       weight      = COALESCE($6, weight)
     WHERE id = $1
     RETURNING ${PATIENT_COLUMNS}`,
    [
      id,
      clean(b.bp),
      numberOrNull(b.heartRate, 'Heart rate'),
      numberOrNull(b.temperature, 'Temperature'),
      numberOrNull(b.spo2, 'SpO2'),
      clean(b.weight)
    ]
  );
  if (!rows.length) throw HttpError(404, 'Patient not found');
  res.json({ patient: rows[0] });
}));

// Add a clinical note (author is the signed-in user)
router.post('/:id/notes', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const text = required(req.body.text, 'Note');
  const { rows } = await query(
    `INSERT INTO clinical_notes (patient_id, author, note_text)
     SELECT $1, full_name, $2 FROM users WHERE id = $3
     RETURNING id, author, note_text AS text, created_at::date::text AS date`,
    [id, text, req.session.userId]
  );
  res.status(201).json({ note: rows[0] });
}));

// Delete a patient and their notes, appointments, prescriptions and labs (administrators only)
router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const { rowCount } = await query('DELETE FROM patients WHERE id = $1', [id]);
  if (!rowCount) throw HttpError(404, 'Patient not found');
  res.json({ ok: true });
}));

module.exports = router;
