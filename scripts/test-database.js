import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

try {
  const migration = await readFile(new URL('../db/migrations/001_create_vehicles.sql', import.meta.url), 'utf8');
  await pool.query(migration);

  const plateNumber = `CI-${randomUUID().slice(0, 8)}`;
  const inserted = await pool.query(
    `INSERT INTO vehicles (plate_number, name, status, odometer_km)
     VALUES ($1, $2, $3, $4)
     RETURNING id, plate_number, name, status, odometer_km`,
    [plateNumber, 'CI test vehicle', 'available', 12000],
  );
  assert.equal(inserted.rowCount, 1);
  assert.equal(inserted.rows[0].plate_number, plateNumber);
  console.log('PASS: vehicle INSERT');

  const selected = await pool.query(
    'SELECT id, name, status, odometer_km FROM vehicles WHERE id = $1',
    [inserted.rows[0].id],
  );
  assert.equal(selected.rowCount, 1);
  assert.equal(selected.rows[0].name, 'CI test vehicle');
  console.log('PASS: vehicle SELECT');

  const updated = await pool.query(
    `UPDATE vehicles
     SET name = $2, status = $3, odometer_km = $4, updated_at = NOW()
     WHERE id = $1
     RETURNING name, status, odometer_km`,
    [inserted.rows[0].id, 'CI updated vehicle', 'maintenance', 12500],
  );
  assert.equal(updated.rowCount, 1);
  assert.equal(updated.rows[0].name, 'CI updated vehicle');
  assert.equal(updated.rows[0].status, 'maintenance');
  assert.equal(Number(updated.rows[0].odometer_km), 12500);
  console.log('PASS: vehicle UPDATE');

  await pool.query('DELETE FROM vehicles WHERE id = $1', [inserted.rows[0].id]);
  console.log('PASS: test cleanup');
  console.log('DATABASE CRUD TESTS PASSED');
} catch (error) {
  console.error('DATABASE CRUD TESTS FAILED');
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
