# CareerDrop analytics

Apply the Prisma migration with `npm run db:deploy` before deploying the site. The new report is at `/admin/analytics`. It starts with events collected after deployment. Historical overview counters have no visitor identifiers and are kept separately.

## Configuration

- Keep `AUTH_SECRET` stable. Visitor and session keys use a keyed hash. Rotating the secret resets visitor continuity.
- First-party analytics works independently of Google. To offer the optional Google choice, set server-only `GA4_MEASUREMENT_ID` and `GA4_API_SECRET` for the same web stream before building. Rebuild when enabling or disabling it.
- Google forwarding uses the [GA4 Measurement Protocol](https://developers.google.com/analytics/devguides/collection/protocol/ga4/sending-events). Only accepted, deduplicated events with the “Allow both” preference are eligible. The server sends a separate client identifier, session start, event name, device class and controlled detail. It never forwards the visitor's headers or URLs. The first-party dashboard is authoritative for source, campaign and job rankings. No Google browser tag is loaded. Verify with a test stream before rollout.
- Run the existing authenticated `/api/cron/expire-jobs` daily for the 400-day event cleanup. Vercel scheduling is in vercel.json. On Netlify, configure a scheduler with the existing cron bearer secret. Set retention separately in GA4.
- The application expects the deployment proxy to set trustworthy forwarding headers for its shared IP-based rate limiter.

## Definitions

Visits count distinct sessions active in the date range. The session cookie refreshes on browser events and expires after 30 minutes. Unique visitors use distinct pseudonymous keys. Clearing cookies or switching browsers can count someone again. Opt-outs, known bots, prefetch requests and admin sessions are excluded. These filters cannot identify every automated client.

Each session gets the source and campaign from its first page view in the selected range. Keep campaign tags nonpersonal and use a letter followed by letters, digits, underscores or hyphens, up to 60 characters. Avoid long numeric sequences. No search terms or free-text answers are collected.

Periods use India time, Monday weeks and calendar months. Trend values show increases over the previous equal-length range, subject to available history. Job rankings use current catalog labels. Click rate equals external Apply clicks divided by job views. Multiple distinct clicks can exceed 100%. No application completion is inferred. Recruiter email, WhatsApp and copy actions are separate in Analytics. The original overview continues to combine contact and link actions.

## Event integration

Use `trackEvent` from `@/lib/track-client` for allowlisted browser events. Use `trackAfterResponse` from `@/services/events` for confirmed server actions or redirects. Only pass identities from a trusted server session. CareerDrop currently authenticates admins only. If job-seeker accounts are added, call the server hook after successful registration with `{kind: "registration"}` and the authenticated non-admin account, and pass the verified identity to subsequent tracking calls. Public beacons cannot submit registrations or account IDs.
