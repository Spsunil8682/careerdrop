# Telegram channel auto-posting

When a job is published, CareerDrop can post it to your Telegram channel: title, company, location, experience, salary, skills and a **View job & apply** button that opens the CareerDrop job page. Visitors apply from the site.

- Only **published** jobs are posted. Drafts, archived and demo jobs never are.
- Each job is posted **once**. Unpublishing and republishing doesn't post it again; use **Post again** on the job's admin page if you want to.
- Recruiter email and phone numbers are never included.
- If Telegram is down or misconfigured, the job still publishes. The reason is shown on the job's admin page and in its publishing history, and you can retry with **Post to Telegram**.
- It works for every way of publishing: the admin form, the Publish button, bulk import and the API.

It is off until you set the two environment variables below.

## Setup

### 1. Create a bot
1. In Telegram, open **@BotFather** and send `/newbot`.
2. Pick a name and a username ending in `bot`.
3. BotFather replies with a **token** like `123456789:AA…`. Treat it like a password: never paste it in chat, in a commit or in the browser. If it leaks, send `/revoke` to BotFather to get a new one.

### 2. Add the bot to your channel
1. Open your channel → **Administrators** → **Add administrator**.
2. Search for your bot and add it.
3. Turn on **Post messages** (everything else can stay off) and save.

### 3. Set the environment variables
| Name | Value |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | the token from BotFather |
| `TELEGRAM_CHAT_ID` | your channel handle, for example `@your_channel` (public channels), or the numeric id `-100…` (private channels) |

On **Netlify**: Site configuration → Environment variables. Tick **Contains secret values** for the token. Then **also add** `TELEGRAM_CHAT_ID` to the `SECRETS_SCAN_OMIT_KEYS` variable (comma-separated, for example `NEXT_PUBLIC_SITE_URL,TELEGRAM_CHAT_ID`): the channel handle isn't secret, and Netlify's secrets scan would otherwise flag it wherever it appears in the code. Redeploy afterwards.

Locally, put them in `.env`. Locally, jobs are **not** posted because their links would point at `localhost`; the test message below still works.

### 4. Check it
Admin → **Community** → **Send test message**. A "CareerDrop is connected" message should appear in the channel.

Then publish a job. It should appear in the channel within a few seconds.

## Troubleshooting

The admin shows these messages:

- **"Telegram rejected the bot token"**: wrong or revoked `TELEGRAM_BOT_TOKEN`.
- **"Channel not found"**: wrong `TELEGRAM_CHAT_ID`, or the handle is missing the `@`.
- **"The bot isn't an administrator of the channel with permission to post"**: add the bot as an admin with **Post messages**.
- **"Telegram's rate limit was hit"**: Telegram allows about 20 posts a minute to one channel. Bulk-publishing many jobs at once can hit it; the ones that failed show **Post to Telegram** on their page.
- **"NEXT_PUBLIC_SITE_URL is a localhost address"**: set it to your real domain.

## Turning it off
Remove `TELEGRAM_BOT_TOKEN` (or `TELEGRAM_CHAT_ID`) and redeploy.
