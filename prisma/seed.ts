/**
 * Development seed. Run with `npm run db:seed`.
 *  - Always: categories, job sources and the settings row.
 *  - If SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are set: the first admin account.
 *  - If SEED_DEMO_JOBS=true: clearly labelled demo jobs (never in production unless SEED_ALLOW_PRODUCTION=true).
 */
import "dotenv/config";
import { demoJobs } from "./demo-jobs";
import { hashPassword, MIN_PASSWORD_LENGTH } from "../src/lib/password";
import { createPrismaClient } from "../src/lib/prisma-client";
import { ensureReferenceData } from "../src/lib/reference-data";
import { createJob } from "../src/services/job.service";

const client = createPrismaClient();

async function main() {
  await ensureReferenceData(client);
  console.log("✓ Categories, job sources and settings ready");

  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`SEED_ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    await client.admin.upsert({
      where: { email },
      create: { email, name: "Admin", passwordHash: await hashPassword(password) },
      update: {}, // an existing admin keeps their current password
    });
    console.log(`✓ Admin account ready: ${email}`);
  } else {
    console.log("• No SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD set, so no admin was created (see `npm run admin:create`)");
  }

  const production = process.env.NODE_ENV === "production" && process.env.SEED_ALLOW_PRODUCTION !== "true";
  if (process.env.SEED_DEMO_JOBS === "true" && !production) {
    if ((await client.job.count({ where: { isDemo: true } })) > 0) {
      console.log("• Demo jobs already exist, skipping");
    } else {
      let created = 0;
      for (const demo of demoJobs()) {
        const job = await createJob(demo.payload, { actor: { type: "SYSTEM", label: "seed" } }, { publish: demo.publish, confirmNotDuplicate: true });
        await client.job.update({ where: { id: job.id }, data: { isDemo: true } });
        created++;
      }
      console.log(`✓ ${created} demo jobs created (labelled "Demo" on the site and hidden from search engines)`);
    }
  } else if (production && process.env.SEED_DEMO_JOBS === "true") {
    console.log("• Demo jobs skipped: refusing to add demo data in production");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => client.$disconnect());
