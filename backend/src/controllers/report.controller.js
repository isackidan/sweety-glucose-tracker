export function createReportController(reports) {
  return {
    async getHistory(req, res) {
      res.json(
        await reports.getHistory(req.userId, req.query.from, req.query.to),
      );
    },
    async getReports(req, res) {
      res.json(await reports.getReports(req.userId, req.query.date));
    },
  };
}
