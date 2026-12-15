# DevPulse

A job discovery site for developers. Visitors browse listings and are sent to the
original posting (company site, LinkedIn, Naukri) or to the recruiter's email or
phone. There are no user accounts and no resume uploads.

Built with Next.js 16 (App Router, Cache Components), React 19, TypeScript and Tailwind CSS 4.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

| Page | Path |
| --- | --- |
| Home: search, categories, featured and latest jobs | `/` |
| Listing: search, category and experience filters, pagination | `/jobs` |
| Job details and apply options | `/jobs/[slug]` |
| Admin: list, publish/unpublish, feature, delete | `/admin` |
| Admin: add / edit a job | `/admin/jobs/new`, `/admin/jobs/[id]/edit` |

## Where things live

```
src/
  types/job.ts            Job, JobInput and filter types
  data/seed-jobs.ts       Dummy listings (all fictional)
  server/job-store.ts     The only module that reads or writes jobs
  lib/
    constants.ts          Categories, experience levels, job types
    job-query.ts          URL filter parsing, search, sort, pagination
    job-form.ts           Admin form values and validation
    apply.ts              Apply-method priority and mailto links
  components/             ui/, layout/, jobs/, admin/
  app/                    Routes; admin/actions.ts holds the server actions
```

## Data

Jobs are stored in `data/jobs.json`. The file is created from the seed data the
first time the site reads jobs. Delete it to reset to the dummy data.

To connect a real backend, reimplement the functions exported from
`src/server/job-store.ts` (`getPublishedJobs`, `getPublishedJobBySlug`,
`getAllJobs`, `getJobById`, `createJob`, `updateJob`, `deleteJob`) against your
database or API. Pages, components and server actions call only those functions.

## Before deploying

- **The admin area has no login.** Anyone who can reach `/admin` can add, edit
  and delete jobs. Add authentication (and a check at the top of each action in
  `src/app/admin/actions.ts`) before putting this on a public URL.
- **The JSON file store needs a writable disk.** It works locally and on a
  regular Node server, but not on serverless hosts such as Vercel, where the
  filesystem is read-only. Move to a database first.

## How "Apply Now" picks a destination

The first available method wins: application link, then LinkedIn, then Naukri,
then email (which opens the visitor's mail app with the subject filled in). The
other methods are listed under "Other ways to apply". If a job has only a phone
number, the page shows the recruiter contact instead of an Apply button.
