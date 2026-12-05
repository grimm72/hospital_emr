# MediCare EMR (Node.js + PostgreSQL)

## One-time setup

1. Install **Node.js** (LTS) and **PostgreSQL**.
2. Create the database. In the PostgreSQL shell (`psql`) or pgAdmin, run:
   ```sql
   CREATE DATABASE medicare_emr;
   ```
3. Copy `.env.example` to `.env` and set `DATABASE_URL` (your PostgreSQL password) and `SESSION_SECRET`.
4. In the VS Code terminal (Terminal > New Terminal), from this folder run:
   ```
   npm install
   npm run db:init
   npm run db:seed        (optional: adds sample patients; it deletes existing patient records first)
   ```

## Run the app

```
npm run dev
```

Open **http://localhost:3000** in your browser. Create an account on the login screen to get started.

## Project layout

```
hospital-emr-sql/
├── db/
│   ├── schema.sql          tables
│   └── seed.sql            optional sample data
├── scripts/
│   └── run-sql.js          runs a .sql file against the database
├── server/
│   ├── index.js            Express app, sessions, routes
│   ├── db.js               PostgreSQL connection pool
│   ├── utils.js            shared validation helpers
│   ├── middleware/auth.js  blocks API calls when not signed in
│   └── routes/             auth, dashboard, patients, appointments, prescriptions, labs
└── public/
    ├── index.html
    ├── css/styles.css
    └── js/
        ├── background.js   animated background
        ├── api.js          fetch helper for the server
        ├── auth.js         sign up, sign in, sign out, theme
        └── app.js          tabs, patients, appointments, prescriptions, labs
```

## Notes

- Passwords are hashed with bcrypt. Sessions are stored in PostgreSQL.
- Use a real `SESSION_SECRET` and HTTPS before storing real patient information. This project is a starting point and is not certified for clinical or HIPAA use.
