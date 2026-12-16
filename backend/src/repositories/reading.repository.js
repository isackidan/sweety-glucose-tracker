const columns = "id, to_char(date,'YYYY-MM-DD') AS date, slot, value";
const slotOrder =
  "CASE slot WHEN 'morning' THEN 1 WHEN 'after_breakfast' THEN 2 WHEN 'after_lunch' THEN 3 ELSE 4 END";

export function createReadingRepository(db) {
  // Every query scopes records to the authenticated user, including mutations.
  return {
    async list(userId, { date, page, limit }) {
      const filter = date ? " AND date=$2" : "";
      const params = date ? [userId, date] : [userId];
      const {
        rows: [{ count }],
      } = await db.query(
        `SELECT count(*)::int AS count FROM readings WHERE user_id=$1${filter}`,
        params,
      );
      const { rows } = await db.query(
        `SELECT ${columns} FROM readings WHERE user_id=$1${filter}
         ORDER BY date DESC, ${slotOrder}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, (page - 1) * limit],
      );
      return { readings: rows, total: count, page, limit };
    },
    async create(userId, { date, slot, value }) {
      const {
        rows: [reading],
      } = await db.query(
        `INSERT INTO readings(date,slot,value,user_id) VALUES($1,$2,$3,$4) RETURNING ${columns}`,
        [date, slot, value, userId],
      );
      return reading;
    },
    async update(userId, id, { date, slot, value }) {
      const {
        rows: [reading],
      } = await db.query(
        `UPDATE readings SET date=$1,slot=$2,value=$3 WHERE id=$4 AND user_id=$5 RETURNING ${columns}`,
        [date, slot, value, id, userId],
      );
      return reading;
    },
    async remove(userId, id) {
      const { rowCount } = await db.query(
        "DELETE FROM readings WHERE id=$1 AND user_id=$2",
        [id, userId],
      );
      return rowCount > 0;
    },
  };
}
