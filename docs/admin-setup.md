# Admin setup and daily use

Job seekers never sign in. Only administrators use `/admin`.

## Create an administrator

```bash
ADMIN_EMAIL=you@example.com npm run admin:create
```

You are prompted for the password (minimum 12 characters; input is hidden). Run the command again with the same email to reset a password. That also unlocks the account.

For local development, `npm run db:seed` also creates an admin from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env`.

Sessions last 8 hours. After 5 failed sign-ins an account locks for 15 minutes, and sign-in attempts are rate limited per visitor.

## What's in the dashboard

| Page | Use it to |
| --- | --- |
| **Overview** | See job totals, daily views, application clicks, top jobs, categories and sources, and community clicks. Pick a date range at the top |
| **Jobs** | Search and filter. Publish, unpublish, feature, expire, archive or delete one or many |
| **New job / Edit** | Fill in the job. The slug is generated. Duplicate warnings appear before you save |
| **Bulk import** | Paste a JSON array of up to 50 jobs. Each is checked and saved as a draft or published, and failures are listed per row |
| **Preview** | Open a draft exactly as visitors will see it |
| **Companies, Categories, Sources** | Manage the lists used by the job form and filters |
| **Community** | Set the WhatsApp and Telegram channel URLs |
| **Reports** | Review jobs that visitors reported as expired or suspicious |
| **API keys** | Create and revoke keys for the publishing API |
| **Activity** | See who changed what, including API changes |

## Posting a job

1. **Jobs → New job.** Enter the title, company, category, location, work mode, employment type and description. Leave anything you do not know empty. The site shows nothing for blank fields.
2. Add at least one **application method**:
   - *External link:* the original posting URL (LinkedIn, Naukri, company page).
   - *Email:* tick **Shared publicly for applications** only if the recruiter posted that address publicly. Otherwise the address stays hidden from visitors.
   - *Phone:* the same rule applies. Tick **WhatsApp allowed** only if the recruiter invited WhatsApp applications.
3. **Save draft**, then **Preview**. When it looks right, **Publish**. A job needs a description of at least 80 characters and one public application method to publish.
4. After publishing, the job's edit page shows a **Social posts** panel; copy the ready-made LinkedIn, WhatsApp and Telegram text. Nothing posts automatically.

## Keeping the list fresh

- Set an **expiry date** on jobs when the source gives one. The daily cron marks them expired.
- Expired jobs stay online with an "expired" notice and are removed from search engines' index (`noindex`) and from the listings.
- Review **Reports** regularly.

## Demo jobs

`npm run db:seed` with `SEED_DEMO_JOBS=true` adds jobs marked **Demo**. They are fictional, flagged `isDemo`, hidden from search engines, and excluded from the sitemap. Delete them before launch.

## Using the publishing API

See [api.md](./api.md). The website does not depend on it.
