// Runs a .sql file against the database in DATABASE_URL.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

(async () => {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node scripts/run-sql.js <file.sql>');
    process.exit(1);
  }
  const sql = fs.readFileSync(path.resolve(file), 'utf8');
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    await client.query(sql);
    console.log(`Ran ${file} successfully`);
  } catch (err) {
    console.error('SQL error:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
})();
