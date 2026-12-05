const express = require('express');
const { query } = require('../db');
const { asyncHandler, HttpError, toId, clean, required } = require('../utils');

const router = express.Router();

const STATUSES = ['Active', 'Discontinued'];

router.get('/', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT r.id, r.patient_id AS "patientId", p.full_name AS "patientName",
            r.medication AS med, r.dose, r.frequency AS freq,
            r.prescribed_on::text AS date, r.status
     FROM prescriptions r JOIN patients p ON p.id = r.patient_id
     ORDER BY r.prescribed_on DESC, r.id DESC`
  );
  res.json({ prescriptions: rows });
}));

router.post('/', asyncHandler(async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `INSERT INTO prescriptions (patient_id, medication, dose, frequency)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [toId(b.patientId), required(b.med, 'Medication'), clean(b.dose), clean(b.freq) || 'As needed']
  );
  res.status(201).json({ id: rows[0].id });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const status = req.body.status;
  if (!STATUSES.includes(status)) throw HttpError(400, 'Invalid status');
  const { rows } = await query(
    'UPDATE prescriptions SET status = $2 WHERE id = $1 RETURNING id, status', [id, status]
  );
  if (!rows.length) throw HttpError(404, 'Prescription not found');
  res.json({ prescription: rows[0] });
}));

module.exports = router;
