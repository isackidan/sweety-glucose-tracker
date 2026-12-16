export function createReadingController(readings) {
  return {
    async list(req, res) {
      res.json(await readings.list(req.userId, req.query));
    },
    async create(req, res) {
      const reading = await readings.create(req.userId, req.body || {});
      res.status(201).json(reading);
    },
    async update(req, res) {
      const reading = await readings.update(
        req.userId,
        req.params.id,
        req.body || {},
      );
      res.json(reading);
    },
    async remove(req, res) {
      await readings.remove(req.userId, req.params.id);
      res.status(204).end();
    },
  };
}
