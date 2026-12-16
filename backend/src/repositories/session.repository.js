export function createSessionRepository(db) {
  return {
    async create(tokenId, userId) {
      await db.query(
        "INSERT INTO auth_sessions(token_id,user_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '8 hours')",
        [tokenId, userId],
      );
    },
    async findUser(tokenId, userId) {
      const {
        rows: [user],
      } = await db.query(
        `SELECT u.id,u.name,u.email FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_id=$1 AND s.user_id=$2 AND s.expires_at>NOW()`,
        [tokenId, userId],
      );
      return user;
    },
    async remove(tokenId) {
      await db.query("DELETE FROM auth_sessions WHERE token_id=$1", [tokenId]);
    },
  };
}
