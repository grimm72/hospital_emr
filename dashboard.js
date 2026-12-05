const express = require('express');
const { query } = require('../db');
const { asyncHandler } = require('../utils');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const [counts, todays] = await Promise.all([
    query(`SELECT
             (SELECT COUNT(*) FROM patients)::int                                    AS patients,
             (SELECT COUNT(*) FROM appointments WHERE appt_date = CURRENT_DATE)::int AS "todayAppointments",
             (SELECT COUNT(*) FROM prescriptions WHERE status = 'Active')::int       AS "activePrescriptions",
             (SELECT COUNT(*) FROM lab_results WHERE flag = 'Pending')::int          AS "pendingLabs"`),
    query(`SELECT a.id, a.patient_id AS "patientId", p.full_name AS "patientName",
                  a.doctor_name AS doctor, a.appt_date::text AS date,
                  to_char(a.appt_time, 'HH24:MI') AS time, a.reason, a.status
           FROM appointments a JOIN patients p ON p.id = a.patient_id
           WHERE a.appt_date = CURRENT_DATE
           ORDER BY a.appt_time, a.id`)
  ]);
  res.json({ stats: counts.rows[0], todayAppointments: todays.rows });
}));

module.exports = router;
