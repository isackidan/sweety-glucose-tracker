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
  await client.query("DELETE FROM readings WHERE user_id=$1", [user.id]);
  const selected = today();
  const days = [
    selected,
    `${selected.slice(0, 7)}-01`,
    ranges(selected).monthly[0],
    ranges(selected).monthly[1],
  ];
  for (const [i, date] of [...new Set(days)].entries()) {
    for (const [j, slot] of Object.keys(slots).entries()) {
      await client.query(
        "INSERT INTO readings(user_id,date,slot,value) VALUES($1,$2,$3,$4)",
        [user.id, date, slot, 90 + i * 7 + j * 18],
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
