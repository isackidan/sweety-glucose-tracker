import bcrypt from "bcryptjs";
import { pool } from "../config/db.js";
import { today, ranges, slots } from "../utils/glucose.js";
const client = await pool.connect();
try {
  await client.query("BEGIN");
  const hash = await bcrypt.hash("SweetyDemo123!", 12);
  const {
    rows: [user],
  } = await client.query(
    "INSERT INTO users(name,email,password_hash) VALUES('Demo Patient','demo@sweety.local',$1) ON CONFLICT(email) DO UPDATE SET password_hash=EXCLUDED.password_hash RETURNING id",
    [hash],
  );
  const selected = today();
  const [previousStart, previousEnd] = ranges(selected).monthly;
  const days = [selected, `${selected.slice(0, 7)}-01`];
  const cursor = new Date(`${previousStart}T00:00:00Z`);
  const end = new Date(`${previousEnd}T00:00:00Z`);
  while (cursor <= end) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  // Four sampled days per older month give the demo historical comparisons.
  const older = new Date(`${previousStart}T00:00:00Z`);
  for (let i = 0; i < 22; i++) {
    older.setUTCMonth(older.getUTCMonth() - 1);
    const month = older.toISOString().slice(0, 7);
    for (const day of ["01", "08", "15", "22"]) days.push(`${month}-${day}`);
  }
  for (const [i, date] of [...new Set(days)].entries()) {
    for (const [j, slot] of Object.keys(slots).entries()) {
      await client.query(
        "INSERT INTO readings(user_id,date,slot,value) VALUES($1,$2,$3,$4) ON CONFLICT (user_id,date,slot) DO NOTHING",
        [user.id, date, slot, 90 + ((i * 7) % 41) + j * 18],
      );
    }
  }
  await client.query("COMMIT");
  console.log("Demo data ready: demo@sweety.local / SweetyDemo123!");
} catch (e) {
  await client.query("ROLLBACK");
  throw e;
} finally {
  client.release();
  await pool.end();
}
