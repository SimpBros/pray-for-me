# Pray For Me

A public prayer-candle wall. Anyone can post a prayer request for free. Other people may light a candle on that request for $1. The public site is the `gh-pages` branch (the contents of `site/`, plus `requests.json`). Wall data is written to `requests.json` on `main` by `.github/workflows/sync.yml`, which also copies that file to `gh-pages`.

Live: https://simpbros.github.io/pray-for-me/

## How a request gets on the wall
1. Someone fills in the form on the site (first name or Anonymous, a short request, an optional category) and is sent to a prefilled GitHub issue. They need a free GitHub account to submit. The issue itself is public, so people should not include last names or anything they would not want public.
2. The intake workflow runs automatically on a new issue. It checks the text (length, profanity, slurs, links, impersonation, mocking language). It never publishes. It labels the issue `needs-review`, `held`, or `needs-fix`, and leaves a short comment.
3. A maintainer reads the issue and, if it can go up, adds the `approved` label. Nothing appears on the wall without that label.
4. Every 10 minutes the sync workflow collects approved issues and paid Stripe candle checkouts, runs each one through the same filters again, and commits `requests.json` if anything changed. The site reads that file and refreshes every 2 minutes.

Failed items are held: only a count is public. The Actions log lists held issue numbers or checkout IDs and the reason. To correct one, edit `overrides.json`:

```json
{
  "approve_requests": {"12": {"n": "Maria", "r": "Please pray for healing.", "c": "health"}},
  "block_requests": [15],
  "approve_candles": {"cs_live_...": {"i": 12, "q": 3}},
  "block_candles": ["cs_live_..."]
}
```

To take a published request down, add its issue number to `block_requests` (and optionally close the issue). To leave it up after closing the issue, keep the `approved` label — sync reads open and closed approved issues.

## Lighting a candle
Each approved request has a Light a candle button. Quantity 1–25, $1 each, applied to that request. The Payment Link custom field `requestid` is prefilled with the request number. Candles are reviewed by the same sync job before the count goes up.

Until a dedicated Stripe account named Pray For Me exists, `config.js` `paymentLink` stays empty and the button reads **Opens soon**.

## Setup (one time)
Do this on a **new, standalone Stripe account** whose statement name is Pray For Me. Do not reuse an existing Stripe account whose statement would show another business name.

- Product: "Pray For Me candle", price `unit_amount` 100 usd, one-time.
- Payment Link: line item quantity 1, `adjustable_quantity` enabled, min 1, max 25.
- Custom fields:
  - key `requestid`, label "Prayer request number", type text, min 1, max 8
- After completion: redirect to `https://simpbros.github.io/pray-for-me/thanks.html`
- Custom submit text: "Novelty keepsake: $1 lights one candle on a public prayer request. Not a donation. Non-refundable."
- Terms of service required; Terms URL `https://simpbros.github.io/pray-for-me/terms.html` in the account public details.
- Statement descriptor: PRAY FOR ME
- Repo secret `STRIPE_KEY`: a Stripe **restricted** key with only *Checkout Sessions: Read*.
- Repo variable `PAYMENT_LINK_ID`: the `plink_...` id.
- In `site/config.js`, set `paymentLink` to the `https://buy.stripe.com/...` URL. Optional: set `contact` to a public email once you have one.

Fees are about 2.9% + 30¢ per checkout, so a single $1 nets about $0.67. Quantity helps the margin ($10 nets about $9.41).

Until the Stripe secret is set, the sync job still publishes approved requests and simply skips candles. GitHub pauses scheduled workflows after 60 days with no repo activity; any commit re-arms it.

Scripture on the site is from the Berean Standard Bible (BSB), public domain. The encouragement verse is Philippians 4:6, quoted exactly and cited as BSB.

## Labels
- `needs-review` — intake accepted the format; waiting on a person.
- `held` — intake rejected the text. Do not approve without an override that also passes the filters.
- `needs-fix` — the issue was not in the expected format.
- `approved` — the only label that can put a request on the wall.
