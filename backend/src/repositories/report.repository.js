export function createReportRepository(db) {
  return {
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
