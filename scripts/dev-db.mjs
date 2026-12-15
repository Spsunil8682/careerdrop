// Runs a real PostgreSQL server without Docker (uses the `embedded-postgres` dev dependency).
//   npm run db:embedded
// Data lives in .data/postgres. Stop with Ctrl-C. Matches DATABASE_URL in .env.example.
import fs from "node:fs";
import EmbeddedPostgres from "embedded-postgres";

const dir = ".data/postgres";
const port = Number(process.env.PGPORT ?? 5432);
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: "careerdrop",
  password: "careerdrop",
  port,
  persistent: true,
  onLog: () => {},
  onError: (e) => console.error(String(e)),
});

if (!fs.existsSync(`${dir}/PG_VERSION`)) await pg.initialise();
await pg.start();
for (const name of ["careerdrop", "careerdrop_test"]) {
  try {
    await pg.createDatabase(name);
  } catch {
    /* already exists */
  }
}
console.log(`PostgreSQL ready on localhost:${port} (databases: careerdrop, careerdrop_test). Ctrl-C to stop.`);

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
