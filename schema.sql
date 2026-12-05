-- MediCare EMR schema (PostgreSQL)
-- Safe to run more than once: uses IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  username       VARCHAR(20)  NOT NULL UNIQUE,
  full_name      VARCHAR(100) NOT NULL,
  role           VARCHAR(30)  NOT NULL DEFAULT 'Nurse',
  password_hash  TEXT         NOT NULL,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patients (
  id           SERIAL PRIMARY KEY,
  full_name    VARCHAR(100) NOT NULL,
  dob          DATE,
  gender       VARCHAR(20),
  phone        VARCHAR(30),
  blood_type   VARCHAR(5),
  allergies    TEXT DEFAULT 'None',
  conditions   TEXT,
  bp           VARCHAR(10),
  heart_rate   INTEGER,
  temperature  NUMERIC(4,1),
  spo2         INTEGER,
  weight       VARCHAR(20),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clinical_notes (
  id          SERIAL PRIMARY KEY,
  patient_id  INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  author      VARCHAR(100),
  note_text   TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appointments (
  id           SERIAL PRIMARY KEY,
  patient_id   INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  doctor_name  VARCHAR(100) NOT NULL,
  appt_date    DATE NOT NULL,
  appt_time    TIME NOT NULL,
  reason       TEXT,
  status       VARCHAR(20) NOT NULL DEFAULT 'Scheduled'
               CHECK (status IN ('Scheduled','Completed','Cancelled','No-show')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id            SERIAL PRIMARY KEY,
  patient_id    INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  medication    VARCHAR(100) NOT NULL,
  dose          VARCHAR(50),
  frequency     VARCHAR(50),
  status        VARCHAR(20) NOT NULL DEFAULT 'Active'
                CHECK (status IN ('Active','Discontinued')),
  prescribed_on DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS lab_results (
  id              SERIAL PRIMARY KEY,
  patient_id      INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  test_name       VARCHAR(100) NOT NULL,
  result_value    VARCHAR(50),
  unit            VARCHAR(30),
  reference_range VARCHAR(50),
  flag            VARCHAR(20) NOT NULL DEFAULT 'Pending'
                  CHECK (flag IN ('Normal','High','Low','Pending')),
  collected_on    DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments (appt_date);
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments (patient_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient ON prescriptions (patient_id);
CREATE INDEX IF NOT EXISTS idx_lab_results_patient ON lab_results (patient_id);
CREATE INDEX IF NOT EXISTS idx_notes_patient ON clinical_notes (patient_id);

-- Staff accounts: ward and admin flag (safe to re-run)
ALTER TABLE users ADD COLUMN IF NOT EXISTS ward VARCHAR(50);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;
-- Existing accounts: old "Administrator" accounts become admins, old "Physician" becomes Doctor
UPDATE users SET is_admin = TRUE WHERE role = 'Administrator';
UPDATE users SET role = 'Doctor' WHERE role = 'Physician';
