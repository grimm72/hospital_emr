const express = require('express');
const { query } = require('../db');
const { asyncHandler, toId, clean, required } = require('../utils');

const router = express.Router();

const FLAGS = ['Normal', 'High', 'Low', 'Pending'];

router.get('/', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT l.id, l.patient_id AS "patientId", p.full_name AS "patientName",
            l.test_name AS test, l.result_value AS result, l.unit,
            l.reference_range AS "range", l.flag, l.collected_on::text AS date
     FROM lab_results l JOIN patients p ON p.id = l.patient_id
     ORDER BY l.collected_on DESC, l.id DESC`
  );
  res.json({ labs: rows });
}));

router.post('/', asyncHandler(async (req, res) => {
  const b = req.body;
  const flag = FLAGS.includes(b.flag) ? b.flag : 'Pending';
  const { rows } = await query(
    `INSERT INTO lab_results (patient_id, test_name, result_value, unit, reference_range, flag)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [toId(b.patientId), required(b.test, 'Test name'), clean(b.result), clean(b.unit), clean(b.range), flag]
  );
  res.status(201).json({ id: rows[0].id });
}));

module.exports = router;
