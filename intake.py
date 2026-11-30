"""On a new GitHub issue: parse, moderate, label needs-review or held. Never publish.

Env: GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_EVENT_PATH (Actions).
This script only labels and comments. It does not write requests.json.
"""
import json, os, sys, urllib.request

from issueparse import parse_issue_body
from moderation import approve_request

API = "https://api.github.com"


def _headers(token):
    return {
        "Authorization": "Bearer " + token,
        "Accept": "application/vnd.github+json",
        "User-Agent": "pray-for-me-intake",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
    }


def api(token, method, path, body=None):
    req = urllib.request.Request(
        API + path,
        data=None if body is None else json.dumps(body).encode(),
        headers=_headers(token),
        method=method,
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        if r.status == 204:
            return {}
        return json.load(r)


def comment_and_label(repo, number, token, labels, body):
    if labels:
        api(token, "POST", f"/repos/{repo}/issues/{number}/labels", {"labels": labels})
    api(token, "POST", f"/repos/{repo}/issues/{number}/comments", {"body": body})


THANKS_OK = (
    "Thank you. This request will appear on the wall only after a person reviews it. "
    "Nothing is published automatically.\n\n"
    "If you included a last name, an address, or anything you would rather keep private, "
    "edit the issue or comment and we’ll use the shorter version.\n\n"
    "A maintainer adds the `approved` label if it can go up."
)

HELD = (
    "Thank you for writing. This request can’t go on the wall as written — usually because of "
    "length, a link, or language that doesn’t fit a public prayer wall.\n\n"
    "Please open a new request with a first name (or Anonymous), a short request (up to 160 "
    "characters), and no links or last names. It will still be reviewed before anything appears."
)

NEEDS_FIX = (
    "Thank you. I couldn’t read a first name and a prayer request in the expected format.\n\n"
    "Please edit this issue so it has these headings (you can use the form on the site):\n\n"
    "### First name\nMaria\n\n### Category\nHealth\n\n### Prayer request\nPlease pray for…\n\n"
    "It will be reviewed before it appears on the wall. Nothing is published automatically."
)


def handle(issue, repo, token):
    if issue.get("pull_request"):
        print("Skip pull request.")
        return 0
    number = issue["number"]
    parsed = parse_issue_body(issue.get("body") or "", issue.get("title") or "")
    if not (parsed.get("name") or "").strip() and not (parsed.get("request") or "").strip():
        comment_and_label(repo, number, token, ["needs-fix"], NEEDS_FIX)
        print(f"Issue #{number}: needs-fix (empty)")
        return 0
    # If headings were missing but body has text, parse_issue_body may have stuffed it into request
    ok, payload = approve_request(parsed.get("name", ""), parsed.get("request", ""), parsed.get("category", ""))
    if not ok:
        # Distinguish unparseable vs rejected
        reason = str(payload)
        if reason.startswith("request: empty") or reason.startswith("request: too short"):
            # Might just be the wrong format
            if "###" not in (issue.get("body") or ""):
                comment_and_label(repo, number, token, ["needs-fix"], NEEDS_FIX)
                print(f"Issue #{number}: needs-fix ({reason})")
                return 0
        comment_and_label(repo, number, token, ["held"], HELD)
        print(f"Issue #{number}: held ({reason})")
        return 0
    comment_and_label(repo, number, token, ["needs-review"], THANKS_OK)
    print(f"Issue #{number}: needs-review ({payload['n']}, {payload['c']})")
    return 0


def main():
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    repo = os.environ.get("GITHUB_REPOSITORY")
    path = os.environ.get("GITHUB_EVENT_PATH")
    if not token or not repo:
        print("GITHUB_TOKEN or GITHUB_REPOSITORY missing")
        return 1
    if not path or not os.path.exists(path):
        print("GITHUB_EVENT_PATH missing")
        return 1
    event = json.load(open(path, encoding="utf-8"))
    issue = event.get("issue")
    if not issue:
        print("No issue in event.")
        return 0
    return handle(issue, repo, token)


if __name__ == "__main__":
    sys.exit(main())
