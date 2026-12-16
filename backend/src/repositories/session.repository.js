export function createSessionRepository(db) {
  return {
    async create(tokenId, userId, refreshHash) {
      const {
        rows: [session],
      } = await db.query(
        "INSERT INTO auth_sessions(token_id,user_id,expires_at,refresh_hash) VALUES($1,$2,NOW()+INTERVAL '8 hours',$3) RETURNING expires_at",
        [tokenId, userId, refreshHash],
      );
      return session;
    },
    async findUser(tokenId, userId) {
      const {
        rows: [user],
      } = await db.query(
        "SELECT u.id,u.name,u.email FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_id=$1 AND s.user_id=$2 AND s.expires_at>NOW()",
        [tokenId, userId],
      );
      return user;
    },
    async rotate(tokenId, oldHash, newHash) {
      // Compare-and-swap prevents two requests from spending the same refresh token.
      const {
        rows: [session],
      } = await db.query(
        `WITH rotated AS (UPDATE auth_sessions SET refresh_hash=$3 WHERE token_id=$1 AND refresh_hash=$2 AND expires_at>NOW() RETURNING user_id,expires_at)
    SELECT u.id,u.name,u.email,r.expires_at FROM rotated r JOIN users u ON u.id=r.user_id`,
        [tokenId, oldHash, newHash],
      );
      return session;
    },
    async remove(tokenId) {
      await db.query("DELETE FROM auth_sessions WHERE token_id=$1", [tokenId]);
    },
  };
}
