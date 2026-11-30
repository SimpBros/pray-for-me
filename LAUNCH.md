# Pray For Me — launch notes
Built November 29, 2026 (CT). Standalone $1 prayer-candle wall. Do not mention or cross-brand any other project on this site or in its posts.

- Repo: https://github.com/SimpBros/pray-for-me (public)
- Site (GitHub Pages): https://simpbros.github.io/pray-for-me/
- Local source: /workspace/pray-for-me/main (repo) and /workspace/pray-for-me/notes (this file is also copied to the repo as LAUNCH.md)

## What it is
Anyone can post a prayer request for free (first name or Anonymous, a short request, optional category). Other people pay $1 per candle they light on that request (quantity 1–25). Each request has a share link and image so people can rally friends (“Light a candle for my mom”). The wall highlights the request with the most candles each calendar month (Central Time). A Christmas banner shows from November 15 through December 31. The encouragement verse is Philippians 4:6, Berean Standard Bible, quoted exactly:

> Be anxious for nothing, but in everything, by prayer and petition, with thanksgiving, present your requests to God.  — Philippians 4:6 · BSB

The wall starts empty. There are no seed or sample prayers.

## How submission and moderation work
1. The site form builds a prefilled GitHub issue (template `.github/ISSUE_TEMPLATE/prayer-request.md`). The person needs a free GitHub account to send it. GitHub issues on a public repo are themselves public, which is why the form asks for a first name only and a short request.
2. When an issue is opened, `.github/workflows/intake.yml` runs `intake.py`. It never publishes. It labels the issue `needs-review` (format and filters look fine), `held` (the text fails the filters), or `needs-fix` (the format is missing), and leaves a short comment.
3. A maintainer reads the issue and, only if it should appear, adds the `approved` label. That is the only way a request gets on the wall.
4. `.github/workflows/sync.yml` runs every 10 minutes (and when an issue is labeled). It collects approved issues plus paid Stripe candle checkouts, runs the same filters again, and commits `requests.json`. The site reads that file from raw.githubusercontent.com and refreshes every 2 minutes.
5. Held items never appear in the public file; only a count does. Details are in the Actions log. Use `overrides.json` to correct or block one.

## GitHub Pages (one-time, no spend)
The repo and workflows are in place. The first “Deploy site” run uploaded the site artifact, then failed with HTTP 404 because Pages is not enabled yet. The Actions `GITHUB_TOKEN` cannot turn Pages on (403: resource not accessible by integration). This is the same one-time settings click used for the other SimpBros github.io sites.

1. Open https://github.com/SimpBros/pray-for-me/settings/pages
2. Under Build and deployment, set Source to **GitHub Actions** and save.
3. Re-run the **Deploy site** workflow (Actions tab → Deploy site → latest run → Re-run, or Run workflow).
4. The live URL should be https://simpbros.github.io/pray-for-me/ usually within a minute or two.

This executor cannot open the GitHub settings UI. A browser agent already signed in as SimpBros can do the click; Nate does not need to be involved unless that sign-in is missing.

## Nate’s remaining steps

### 1. Stripe (required before anyone can pay)
Create a **new, free Stripe account** whose statement name is Pray For Me. Do not reuse an existing Stripe account whose statement would show another business name.

Then:
1. Connect that new account to the bot through the same Stripe MCP OAuth flow used for other standalone sites (the new account only).
2. We’ll create the $1 Payment Link from the README spec (field `requestid`, quantity 1–25, redirect to /thanks.html), add the repo secret `STRIPE_KEY` (restricted, Checkout Sessions: Read only) and the repo variable `PAYMENT_LINK_ID`, and set `paymentLink` in `site/config.js`. Until then the button stays **Opens soon**.

Fees are about 2.9% + 30¢ per checkout, so a single $1 nets about $0.67. Quantity helps ($10 nets about $9.41).

### 2. Optional custom domain (~$12/year)
The site lives on github.io until you want a custom domain. A new purchase needs your spend yes, about $12/year at Namecheap. A later name such as prayforme.com / lightacandlefor.me / aprayerforme.com would fit. Email stays unset in config.js until there is a domain to hang a mailbox on.

### 3. Approving the first requests
Watch the repo’s Issues tab. For each `needs-review` issue, read it, then add the `approved` label if it can go up. Do not approve `held` issues without fixing the text through `overrides.json`. Sync usually publishes within 10 minutes of the label (you can also run the “Sync requests and candles” workflow by hand).

### 4. Launch posts
Drafts are below. They are not posted. Use owned free channels only (personal accounts). Do not cross-post to any other brand.

## Draft launch posts (NOT posted) — faith audience, Christmas angle
1. X / Instagram: This Christmas, post a prayer for free, then let people light a $1 candle on it. Share the link — “Light a candle for my mom” — and watch the candles gather. A small public keepsake, not a donation. [link]
2. Facebook (personal, faith-friendly): I made a simple wall for the people we carry. You can post a short prayer request at no cost (first name, or Anonymous). Friends can light a $1 candle on it and pass the link around. Each month the request with the most candles is highlighted. It’s a keepsake, not a church and not a charity. If you want to put a name up this December: [link]
3. Instagram / Facebook caption with the share-card image: “Light a candle for Maria.” That’s the text they get. The request is free to post. A candle is $1. Share it in a text or a group chat so people can add theirs. Christmas candles are open: [link]
4. Shorts / TikTok script (screen recording of an empty wall, then the post-a-prayer form, then a glowing candle card): “If someone you love needs prayer this Christmas, put their first name on this wall. It’s free. Then send the link so people can light a dollar candle for them. It isn’t a donation. It’s just a small public place to gather around a request.” On-screen: “Pray For Me · Post free · $1 a candle.”
5. Mid-December reminder (X / Instagram / Facebook): There’s still time to light a Christmas candle for someone you’re carrying. Post a short prayer for free, or add a $1 candle to one that’s already there, and share the link so others can join. The December “most prayed for” highlight is open until midnight Central on the 31st: [link]
