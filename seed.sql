-- Sample data for testing.
-- WARNING: this deletes all existing patient, note, appointment, prescription and lab records.
-- User accounts are not touched.

TRUNCATE clinical_notes, appointments, prescriptions, lab_results, patients RESTART IDENTITY CASCADE;

INSERT INTO patients (full_name, dob, gender, phone, blood_type, allergies, conditions, bp, heart_rate, temperature, spo2, weight) VALUES
  ('Sarah Johnson', '1985-04-12', 'Female', '555-0142', 'O+',  'Penicillin',    'Hypertension',      '128/82', 72, 98.6, 98, '68 kg'),
  ('Michael Chen',  '1972-11-03', 'Male',   '555-0187', 'A-',  'None',          'Type 2 diabetes',   '135/88', 80, 98.9, 97, '92 kg'),
  ('Aisha Patel',   '1999-07-22', 'Female', '555-0199', 'B+',  'Latex, Sulfa',  'Asthma',            '118/76', 68, 98.4, 99, '60 kg');

INSERT INTO clinical_notes (patient_id, author, note_text) VALUES
  ((SELECT id FROM patients WHERE full_name = 'Sarah Johnson'), 'Dr. Patel', 'BP improving on current dosage. Continue monitoring.');

INSERT INTO appointments (patient_id, doctor_name, appt_date, appt_time, reason, status) VALUES
  ((SELECT id FROM patients WHERE full_name = 'Sarah Johnson'), 'Dr. Patel',   CURRENT_DATE,     '09:00', 'Follow-up: hypertension', 'Scheduled'),
  ((SELECT id FROM patients WHERE full_name = 'Michael Chen'),  'Dr. Chen',    CURRENT_DATE,     '11:30', 'Diabetes review',         'Scheduled'),
  ((SELECT id FROM patients WHERE full_name = 'Aisha Patel'),   'Dr. Williams', CURRENT_DATE + 1, '14:00', 'Asthma check',            'Scheduled');

INSERT INTO prescriptions (patient_id, medication, dose, frequency, status) VALUES
  ((SELECT id FROM patients WHERE full_name = 'Sarah Johnson'), 'Lisinopril', '10 mg',  'Once daily',  'Active'),
  ((SELECT id FROM patients WHERE full_name = 'Michael Chen'),  'Metformin',  '500 mg', 'Twice daily', 'Active');

INSERT INTO lab_results (patient_id, test_name, result_value, unit, reference_range, flag) VALUES
  ((SELECT id FROM patients WHERE full_name = 'Michael Chen'),  'HbA1c',     '7.4', '%',       '4.0–5.6', 'High'),
  ((SELECT id FROM patients WHERE full_name = 'Sarah Johnson'), 'Potassium', '4.1', 'mmol/L',  '3.5–5.1', 'Normal'),
  ((SELECT id FROM patients WHERE full_name = 'Aisha Patel'),   'CBC',       NULL,  NULL,      NULL,      'Pending');
