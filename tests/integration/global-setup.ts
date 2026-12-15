import { execSync } from "node:child_process";

export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://careerdrop:careerdrop@localhost:5432/careerdrop_test";
  const dbName = new URL(url).pathname.slice(1);
  // Tests truncate every table. Refuse to run against anything that isn't clearly a test database.
  if (!/test/i.test(dbName)) throw new Error(`Refusing to run integration tests against "${dbName}". TEST_DATABASE_URL must name a test database.`);
  execSync("npx prisma migrate deploy", { stdio: "pipe", env: { ...process.env, DATABASE_URL: url } });
}
