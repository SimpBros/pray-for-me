"""Parse a GitHub issue body into name, category, and prayer request."""
import re

HEADING_RE = re.compile(r"^#{1,3}\s+(.+?)\s*$", re.M)


def _normalize_heading(h):
    return re.sub(r"[^a-z]+", "", (h or "").lower())


ALIASES = {
    "firstname": "name",
    "name": "name",
    "yourname": "name",
    "postedas": "name",
    "category": "category",
    "prayerrequest": "request",
    "request": "request",
    "prayer": "request",
    "therequest": "request",
}


def parse_issue_body(body, title=""):
    """Return dict with raw name, category, request (may be empty). Never raises."""
    text = (body or "").replace("\r\n", "\n").replace("\r", "\n")
    # Strip HTML comments
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    fields = {}
    matches = list(HEADING_RE.finditer(text))
    if matches:
        for i, m in enumerate(matches):
            key = ALIASES.get(_normalize_heading(m.group(1)))
            if not key:
                continue
            start = m.end()
            end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
            value = text[start:end].strip()
            fields[key] = value
    name = fields.get("name", "")
    category = fields.get("category", "")
    request = fields.get("request", "")
    # Fallback: if no headings, use the whole body as the request and any title "for X"
    if not request and not name:
        request = text.strip()
        m = re.search(r"for\s+(.+)$", title or "", re.I)
        if m:
            name = m.group(1).strip()
    elif not request:
        # leftover paragraphs after fields
        request = fields.get("request", "")
    return {"name": name, "category": category, "request": request, "title": title or ""}
