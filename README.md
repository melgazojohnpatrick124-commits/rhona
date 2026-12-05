# Rhona on Vercel

Rhona, the test paper checker, as your own website.
Developed by John Patrick Melgazo, inspired by his wife, Teacher Rhona Melgazo.

## What's in this folder

| File | What it does |
|---|---|
| `index.html` | The Rhona app |
| `rhona-vercel.js` | Connects the app to this website: Claude reading, Gmail sending, downloads |
| `api/read.js` | Server function that sends a paper's photo to Claude. Your API key stays here, hidden. |
| `api/config.js` | Tells the app what has been set up (contains no secrets) |
| `vercel.json` | Security settings, and allows up to 60 seconds for reading a paper |
| `package.json` | Tells Vercel this is a Node project (no packages to install) |

## What works with no setup

These work as soon as the site is online:
- **Printed answer sheets:** read on the phone. Works with or without the corner squares.
- **Your data:** sections, score sheets, Excel downloads, the offline queue, the PIN lock and encryption, backups, appearance.

## Setup: about 30 minutes, once

You'll set up three things: an Anthropic API key (Claude reading), a Vercel site, and Google sign-in (Gmail sending).

### 1. Get an Anthropic API key

This lets Claude read short answers, essays, grammar, the AI-writing check, and any sheet the phone can't line up.

1. Go to **console.anthropic.com** and create an account.
2. Add billing credit. **Every paper Claude reads costs a small amount, charged to this account.**
3. Create an **API key** and copy it. Keep it secret: anyone with the key can spend your credit.

### 2. Put the site on Vercel

The easiest way needs no coding tools:

1. Create a free account on **github.com**. Make a **new private repository** named `rhona`.
2. In the repository, choose **Add file → Upload files**. Drag in **everything inside this folder**, including the `api` folder, then commit.
3. Create an account on **vercel.com**. Choose **Add New → Project**, import the `rhona` repository, and click **Deploy**.
4. Vercel gives you an address like `https://rhona-yourname.vercel.app`. Write it down.

If you use a terminal, `npx vercel` inside this folder also works.

Vercel's free Hobby plan is for personal, non-commercial use. If Rhona will be sold or run for a business, use a paid Vercel plan.

### 3. Add your settings to Vercel

In your Vercel project, open **Settings → Environment Variables** and add:

| Name | Value | Needed? |
|---|---|---|
| `ANTHROPIC_API_KEY` | The key from step 1 | Yes, for Claude reading |
| `RHONA_PASSCODE` | A passcode you choose, for example `rizal-2026` | **Strongly recommended.** Without it, anyone who finds your address can use your Claude credit. Teachers enter it once per phone. |
| `GOOGLE_CLIENT_ID` | From step 4 | Yes, for sending emails |
| `RHONA_MODEL` | A Claude model name | Optional. The default is `claude-sonnet-5-5`. |
| `RHONA_RATE_LIMIT` | A number, for example `40` | Optional: the most papers per device in 10 minutes (default 40) |

After adding or changing these, open **Deployments** and **Redeploy**, so the site picks them up.

### 4. Set up Gmail sending (Google sign-in)

Each teacher signs in with Google and sends scores from **their own Gmail**. Rhona asks only for permission to **send** email. It can't read anyone's inbox.

1. Go to **console.cloud.google.com** and create a project named `Rhona`.
2. Turn on the **Gmail API** for the project.
3. Set up the **OAuth consent screen** (Google Auth Platform):
   - User type **External**, app name **Rhona**, and your email as the support contact.
   - Add the scope `https://www.googleapis.com/auth/gmail.send` ("Send email on your behalf").
   - While the app is in **Testing**, add each teacher's Gmail address as a **test user**. Up to 100 people can use it this way.
4. Create **Credentials → OAuth client ID → Web application**:
   - Under **Authorized JavaScript origins**, add your Vercel address, for example `https://rhona-yourname.vercel.app`, with no slash at the end.
   - Copy the **Client ID** (it ends in `.apps.googleusercontent.com`) into `GOOGLE_CLIENT_ID` in Vercel, then redeploy.

While the app is in Testing, Google shows teachers a "Google hasn't verified this app" screen when they sign in. They tap **Continue**. To remove that screen for everyone, submit the app for Google's verification. Send-only is a "sensitive" permission, not a "restricted" one, so the paid security assessment isn't needed.

## Running it on Netlify (free plan allows selling)

This folder works on Netlify as is: `netlify.toml` and `netlify/functions/` do the same job as `vercel.json` and `api/` do on Vercel.

1. In Netlify, choose **Add new project → Import an existing project**, pick this GitHub repository, and deploy. The settings come from `netlify.toml`.
2. Open **Project configuration → Environment variables** and add `ANTHROPIC_API_KEY`, `RHONA_PASSCODE` and, for Gmail, `GOOGLE_CLIENT_ID`, the same as in step 3 above. Make sure their scope includes **Functions**, then redeploy.
3. For Gmail, add your Netlify address (for example `https://rhona-xxxx.netlify.app`) under **Authorized JavaScript origins** in Google Cloud.

Netlify gives each paper up to 60 seconds to be read, which is enough for long essays.

## Running it on GitHub Pages instead (free, no server)

GitHub Pages serves the site at `https://<your-github-name>.github.io/rhona/`.

**What works:** printed answer sheets read on the phone, sections, score sheets, Excel, the offline queue, the lock and backups. Gmail sending works too, once it's set up below.

**What doesn't:** reading essays and short answers with Claude. GitHub Pages can't keep an API key secret, so `api/read.js` doesn't run there. Use Rhona on claude.ai, or the Vercel setup above, for those.

**Gmail sending on GitHub Pages:**
1. Follow step 4 above.
2. For **Authorized JavaScript origins**, add `https://<your-github-name>.github.io`, with no `/rhona` and no slash at the end.
3. Paste the Client ID into `rhona-config.json`, as `"googleClientId": "…apps.googleusercontent.com"`, and commit.

The client ID is public by design, so it's safe in this file. Never put an API key in this repository.

## Differences from the claude.ai version

- **Reading costs:** Claude reading is paid from your Anthropic account, not each teacher's own Claude plan.
- **Sending:** emails go out after the teacher signs in with Google. Google's own sending limits apply, and Rhona still stops at 400 a day.
- **No drafts:** "Save as Gmail draft" is hidden. It needs a restricted Gmail permission that requires the paid review.
- **Teacher's name:** typed once in Rhona, since there's no Claude profile to fill it in.

## Privacy

- **Stays on each phone:** answer keys, class lists and scores. Nothing is stored on the server.
- **Photos:** a paper's photo passes through `api/read.js` to Claude (Anthropic) only when Claude reads it, and is never saved or logged. Printed answer sheets are read on the phone and never leave it.
- **Google sign-in:** stays in the teacher's browser tab, and is never sent to the server.

## Updating Rhona later

When Rhona gets new features in the claude.ai version, ask Claude to rebuild this Vercel folder. Upload the new files to your GitHub repository, replacing the old ones, and Vercel redeploys on its own.
