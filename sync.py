"""Build requests.json from approved GitHub issues and paid Stripe candle checkouts.

Env:
  GITHUB_REPOSITORY  owner/repo (set automatically in Actions)
  GITHUB_TOKEN       or GH_TOKEN, to list issues (Actions token is enough)
  STRIPE_KEY         restricted key, Checkout Sessions: Read (optional until payments open)
  PAYMENT_LINK_ID    plink_... (optional until payments open)

Overrides: overrides.json
  {
    "approve_requests": {"12": {"n": "Maria", "r": "Please pray for healing.", "c": "health"}},
    "block_requests": [15],
    "approve_candles": {"cs_live_...": {"i": 12, "q": 3}},
    "block_candles": ["cs_live_..."]
  }

Held requests and held candles are never written to the public file; only counts.
A request is published only when the issue has the `approved` label (or a manual
approve override) AND it passes moderation.
"""
import json, os, sys, urllib.parse, urllib.request, base64, datetime, re
from zoneinfo import ZoneInfo
from collections import defaultdict

from moderation import approve_request
from issueparse import parse_issue_body

TZ = ZoneInfo("America/Chicago")
API_STRIPE = "https://api.stripe.com/v1/checkout/sessions"
API_GH = "https://api.github.com"


def _gh_token():
    return os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN") or ""


def _gh_repo():
    return os.environ.get("GITHUB_REPOSITORY") or ""


def fetch_sessions(key, plink):
    out, after = [], None
    while True:
        q = {"payment_link": plink, "status": "complete", "limit": 100}
        if after:
            q["starting_after"] = after
        req = urllib.request.Request(API_STRIPE + "?" + urllib.parse.urlencode(q))
        req.add_header("Authorization", "Basic " + base64.b64encode((key + ":").encode()).decode())
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.load(r)
        out += data["data"]
        if not data.get("has_more"):
            return out
        after = data["data"][-1]["id"]


def field(s, key):
    for f in s.get("custom_fields") or []:
        if f.get("key") != key:
            continue
        if f.get("type") == "dropdown" or f.get("dropdown"):
            return (f.get("dropdown") or {}).get("value") or ""
        return (f.get("text") or {}).get("value") or ""
    return ""


def fetch_approved_issues(repo, token, label="approved"):
    """All issues (open or closed) with the approved label. PRs are skipped."""
    if not repo or not token:
        return []
    out, page = [], 1
    headers = {
        "Authorization": "Bearer " + token,
        "Accept": "application/vnd.github+json",
        "User-Agent": "pray-for-me-sync",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    while True:
        q = {"state": "all", "labels": label, "per_page": 100, "page": page}
        url = f"{API_GH}/repos/{repo}/issues?" + urllib.parse.urlencode(q)
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=30) as r:
            batch = json.load(r)
        if not batch:
            break
        for item in batch:
            if item.get("pull_request"):
                continue
            out.append(item)
        if len(batch) < 100:
            break
        page += 1
    return out


def month_key(ts, now=None):
    dt = datetime.datetime.fromtimestamp(ts, TZ)
    return f"{dt.year:04d}-{dt.month:02d}"


def current_month(now=None):
    now = now or datetime.datetime.now(TZ)
    if now.tzinfo is None:
        now = now.replace(tzinfo=TZ)
    now = now.astimezone(TZ)
    return f"{now.year:04d}-{now.month:02d}"


def parse_request_id(raw):
    text = (raw or "").strip()
    m = re.search(r"\d+", text)
    if not m:
        return None
    try:
        n = int(m.group(0))
    except ValueError:
        return None
    return n if n > 0 else None


def build(issues, sessions, overrides, now=None):
    now = now or datetime.datetime.now(datetime.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=datetime.timezone.utc)
    month = current_month(now)
    blocked_req = {int(x) for x in overrides.get("block_requests", [])}
    manual_req = {str(k): v for k, v in (overrides.get("approve_requests") or {}).items()}
    blocked_cs = set(overrides.get("block_candles", []))
    manual_cs = overrides.get("approve_candles") or {}

    held_requests = []
    rows = {}  # issue number -> record (without candles)

    # Manual approve can introduce a request that isn't in the issue list
    extra_ids = [int(k) for k in manual_req if str(k).isdigit() and int(k) not in {i.get("number") for i in issues}]
    for num in extra_ids:
        val = manual_req[str(num)]
        if not isinstance(val, dict):
            continue
        issues = list(issues) + [{"number": num, "body": "", "title": "", "created_at": None, "labels": [{"name": "approved"}], "_manual": True}]

    for issue in sorted(issues, key=lambda x: x.get("number") or 0):
        num = issue.get("number")
        if not num:
            continue
        if num in blocked_req:
            continue
        parsed = parse_issue_body(issue.get("body") or "", issue.get("title") or "")
        name, request, category = parsed["name"], parsed["request"], parsed["category"]
        created = issue.get("created_at")
        if created:
            try:
                t = int(datetime.datetime.fromisoformat(created.replace("Z", "+00:00")).timestamp())
            except ValueError:
                t = int(now.timestamp())
        else:
            t = int(now.timestamp())
        if str(num) in manual_req:
            val = manual_req[str(num)]
            if isinstance(val, str):
                request = val
            elif isinstance(val, dict):
                name = val.get("n", name)
                request = val.get("r", request)
                category = val.get("c", category)
                if val.get("t"):
                    t = int(val["t"])
        ok, payload = approve_request(name, request, category)
        if not ok:
            held_requests.append({"id": num, "reason": payload})
            continue
        rows[num] = {
            "i": num,
            "n": payload["n"],
            "r": payload["r"],
            "c": payload["c"],
            "t": t,
            "candles": 0,
            "candles_month": 0,
        }

    held_candles = []
    paid = 0
    dollars = 0.0
    for s in sorted(sessions or [], key=lambda s: (s.get("created") or 0, s.get("id") or "")):
        if s.get("payment_status") != "paid":
            continue
        paid += 1
        cents = s.get("amount_total") or 0
        dollars += cents / 100
        qty = max(1, cents // 100)
        sid = s["id"]
        if sid in blocked_cs:
            continue
        rid = parse_request_id(field(s, "requestid"))
        if sid in manual_cs:
            val = manual_cs[sid]
            if isinstance(val, dict):
                if val.get("i") is not None:
                    rid = parse_request_id(str(val.get("i")))
                if val.get("q"):
                    qty = max(1, int(val["q"]))
            elif isinstance(val, int):
                rid = val
        if not rid or rid not in rows:
            held_candles.append({"id": sid, "reason": "unknown request" if rid else "missing request id", "qty": qty, "i": rid})
            continue
        rows[rid]["candles"] += qty
        if month_key(s.get("created") or 0) == month:
            rows[rid]["candles_month"] += qty

    requests = sorted(rows.values(), key=lambda x: (x["t"], x["i"]), reverse=True)
    month_candidates = [x for x in requests if x["candles_month"] > 0]
    month_top = None
    if month_candidates:
        top = sorted(month_candidates, key=lambda x: (-x["candles_month"], x["t"], x["i"]))[0]
        month_top = {
            "i": top["i"],
            "n": top["n"],
            "r": top["r"],
            "c": top["c"],
            "candles": top["candles"],
            "candles_month": top["candles_month"],
            "t": top["t"],
        }

    return {
        "updated": now.astimezone(datetime.timezone.utc).isoformat(timespec="seconds"),
        "request_count": len(requests),
        "candle_count": sum(x["candles"] for x in requests),
        "held_requests": len(held_requests),
        "held_candles": len(held_candles),
        "paid_count": paid,
        "dollars": round(dollars, 2),
        "month": month,
        "month_top": month_top,
        "requests": requests,
    }, held_requests, held_candles


def main():
    repo = _gh_repo()
    token = _gh_token()
    key, plink = os.environ.get("STRIPE_KEY"), os.environ.get("PAYMENT_LINK_ID")
    overrides = json.load(open("overrides.json")) if os.path.exists("overrides.json") else {}
    issues = []
    if repo and token:
        issues = fetch_approved_issues(repo, token)
        print(f"Fetched {len(issues)} approved issues.")
    else:
        print("GITHUB_REPOSITORY or token not set; no issues to fetch.")
    sessions = []
    if key and plink:
        sessions = fetch_sessions(key, plink)
        print(f"Fetched {len(sessions)} Stripe sessions.")
    else:
        print("STRIPE_KEY or PAYMENT_LINK_ID not set; no candles to fetch.")
    data, held_r, held_c = build(issues, sessions, overrides)
    old = json.load(open("requests.json")) if os.path.exists("requests.json") else {}
    skip = {"updated"}
    if {k: v for k, v in old.items() if k not in skip} == {k: v for k, v in data.items() if k not in skip}:
        print("No change.")
        return 0
    json.dump(data, open("requests.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {data['request_count']} requests, {data['candle_count']} candles, {len(held_r)} held requests, {len(held_c)} held candles.")
    for h in held_r:
        print("HELD REQUEST", h["id"], h["reason"])
    for h in held_c:
        print("HELD CANDLE", h["id"], h["reason"], h["qty"], "x")
    return 0


if __name__ == "__main__":
    sys.exit(main())
