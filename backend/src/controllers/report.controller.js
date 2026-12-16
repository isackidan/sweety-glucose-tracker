export function createReportController(reports) {
  return {
    async getReports(req, res) {
      res.json(await reports.getReports(req.userId, req.query.date));
    },
  };
}
