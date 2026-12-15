/**
 * Creates or resets an admin account.
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long passphrase' npm run admin:create
 * Without ADMIN_PASSWORD you are prompted for it (input is hidden).
 */
import "dotenv/config";
import readline from "node:readline";
import { hashPassword, MIN_PASSWORD_LENGTH } from "../src/lib/password";
import { createPrismaClient } from "../src/lib/prisma-client";

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const write = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput;
    process.stdout.write(question);
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = () => {};
    rl.question("", (answer) => {
      (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = write;
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? process.argv[2] ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Set ADMIN_EMAIL to a valid email address.");
  const password = process.env.ADMIN_PASSWORD ?? (await askHidden("Password: "));
  if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`);

  const client = createPrismaClient();
  try {
    const passwordHash = await hashPassword(password);
    const existed = await client.admin.findUnique({ where: { email } });
    await client.admin.upsert({
      where: { email },
      create: { email, name: "Admin", passwordHash },
      update: { passwordHash, isActive: true, failedLoginCount: 0, lockedUntil: null },
    });
    console.log(`${existed ? "Updated password for" : "Created"} admin ${email}`);
  } finally {
    await client.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
