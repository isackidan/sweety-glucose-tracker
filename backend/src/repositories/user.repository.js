export function createUserRepository(db) {
  return {
    async create({ name, email, passwordHash }) {
      const {
        rows: [user],
      } = await db.query(
        "INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id,name,email",
        [name, email, passwordHash],
      );
      return user;
    },
    async findByEmail(email) {
      const {
        rows: [user],
      } = await db.query(
        "SELECT id,name,email,password_hash FROM users WHERE email=$1",
        [email],
      );
      return user;
    },
  };
}
