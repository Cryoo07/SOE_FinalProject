// Applies db/schema.sql to the database configured in .env.
// Usage: npm run db:init
//
// The script is idempotent - every statement uses "IF NOT EXISTS", so it is
// safe to run against an existing database.

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD
});

async function main() {
  const schemaPath = path.join(__dirname, '..', 'db', 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(sql);
  console.log('Database schema applied from db/schema.sql');
}

main()
  .catch(error => {
    console.error('Could not apply the schema:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
