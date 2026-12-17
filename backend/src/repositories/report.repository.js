export function createReportRepository(db) {
  return {
    async summarizeMonths(userId, start, end) {
      const { rows } = await db.query(
        `WITH months AS (
          SELECT month_start FROM generate_series($2::date::timestamp, $3::date::timestamp, interval '1 month') AS m(month_start)
        )
        SELECT to_char(m.month_start, 'YYYY-MM') AS month,
          count(r.id)::int AS count, min(r.value) AS lowest, max(r.value) AS highest,
          round(avg(r.value), 1)::float AS average
        FROM months m LEFT JOIN readings r ON r.user_id = $1
          AND r.date >= m.month_start AND r.date < m.month_start + interval '1 month'
        GROUP BY m.month_start ORDER BY m.month_start`,
        [userId, start, end],
      );
      return rows;
    },
    async summarize(userId, period) {
      // One statement keeps all three summaries on one database snapshot.
      const { rows } = await db.query(
        `WITH periods(name,start_date,end_date) AS (
          VALUES ('daily',$2::date,$3::date),
                 ('monthToDate',$4::date,$5::date),
                 ('monthly',$6::date,$7::date)
        )
        SELECT p.name, count(r.id)::int AS count,
          max(r.value) AS highest, min(r.value) AS lowest,
          round(avg(r.value),1)::float AS average,
          coalesce(json_agg(json_build_object(
            'id',r.id,'date',to_char(r.date,'YYYY-MM-DD'),'slot',r.slot,'value',r.value
          ) ORDER BY CASE r.slot WHEN 'morning' THEN 1 WHEN 'after_breakfast' THEN 2
            WHEN 'after_lunch' THEN 3 ELSE 4 END)
          FILTER (WHERE r.id IS NOT NULL),'[]') AS readings
        FROM periods p LEFT JOIN readings r
          ON r.user_id=$1 AND r.date BETWEEN p.start_date AND p.end_date
        GROUP BY p.name`,
        [userId, ...period.daily, ...period.monthToDate, ...period.monthly],
      );
      return rows;
    },
  };
}
