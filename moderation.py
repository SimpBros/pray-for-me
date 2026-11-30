"""Prayer-request and name rules. approve_request(name, request, category) -> (ok, payload_or_reason)."""
import re, unicodedata

MAX_NAME = 30
MAX_REQUEST = 160
CATEGORIES = {"health", "family", "finances", "grief", "work", "other"}
LEET = str.maketrans({"0": "o", "1": "i", "!": "i", "3": "e", "4": "a", "@": "a", "5": "s", "$": "s", "7": "t", "8": "b", "9": "g", "|": "i", "+": "t"})

STRONG = [
    "fuck", "fuk", "fck", "shit", "cunt", "nigg", "niga", "faggot", "fagot", "retard", "whore", "slut",
    "bitch", "pussy", "dickhead", "porn", "rapist", "hitler", "kkk", "chink", "kike", "wetback", "tranny",
    "beaner", "raghead", "towelhead", "motherf", "asshole", "jizz", "dildo", "molest", "pedophile", "siegheil",
    "killyourself", "whitepower",
]
WORDS = {"ass", "fag", "fags", "dick", "sex", "nsfw", "xxx", "hoe", "hoes", "twat", "wank", "nig", "jap", "homo",
         "cum", "anal", "tits", "cock", "coon", "spic", "boob", "boobs", "gook", "paki", "rape", "pedo", "nazi",
         "dyke", "kys", "heil", "isis", "penis", "vagina", "1488"}
# "gay" omitted as a whole-word block so a sincere request isn't rejected; slurs remain in STRONG.

IMPERSONATE = [
    "official", "moderator", "verified", "customerservice", "prayforme",
    "elonmusk", "mrbeast", "taylorswift",
    "donaldtrump", "trump", "joebiden", "barackobama", "kamalaharris", "jeffbezos", "markzuckerberg",
    "zuckerberg", "billgates", "kimkardashian", "beyonce", "rihanna", "oprah", "dwaynejohnson", "lebronjames",
    "cristianoronaldo", "lionelmessi", "popefrancis", "popeleo", "thepope", "kingcharles", "ceoof", "chatgpt", "openai",
]
IMPERSONATE_WORDS = {
    "admin", "support", "staff", "stripe", "biden", "obama", "kanye", "drake", "messi", "therock", "president",
    "apple", "google", "amazon", "tesla", "microsoft", "nike", "netflix", "tiktok", "youtube", "instagram", "facebook",
    "mcdonalds", "cocacola", "ceo",
}

MOCK_STRONG = [
    "skydaddy", "skyfairy", "imaginaryfriend", "fairytalegod", "godisdead", "fakebible", "fakejesus",
    "stupidgod", "dumbgod", "screwgod", "screwjesus", "damnsgod", "goddamn", "hailsatan", "allhailsatan",
    "satanicbible", "losergod", "stupidbible", "dumbbible", "bibleisfake", "jesusisafake", "godisntreal",
    "godisnotreal", "burninhell", "gotoshell",
]
MOCK_HONOR_WORDS = {"satan", "lucifer", "beelzebub", "antichrist", "satanist"}

URL_RE = re.compile(r"(https?:|www\.|\.(com|net|org|io|co|gg|ly|me|xyz|app|shop|store|info|biz|tv|us|uk)\b|\w+\.\w{2,}/|@\w|#\w|t\.me|discord|onlyfans|telegram|whatsapp|cashapp|venmo|\$[a-z])", re.I)


def clean(text):
    text = unicodedata.normalize("NFKC", text or "")
    text = "".join(ch for ch in text if unicodedata.category(ch)[0] != "C")
    return re.sub(r"\s+", " ", text).strip()


def squash(text):
    s = unicodedata.normalize("NFKD", text.lower())
    s = "".join(ch for ch in s if not unicodedata.combining(ch)).translate(LEET)
    s = re.sub(r"[^a-z]", "", s)
    return re.sub(r"(.)\1{2,}", r"\1\1", s)


def _content_ok(raw, max_len, allow_empty=False, kind="text"):
    text = clean(raw)
    if not text:
        return (True, "") if allow_empty else (False, "empty")
    if len(text) > max_len:
        return False, "too long"
    if URL_RE.search(text):
        return False, "link/handle/promo"
    if any(not (unicodedata.category(ch)[0] in "LMNZ" or ch in ".,'&!?-+:()\"" or unicodedata.category(ch) == "So"
                or ch in "\u200d\ufe0f") for ch in text):
        return False, "odd characters"
    sq = squash(text)
    sq1 = re.sub(r"(.)\1+", r"\1", sq)
    if len(sq) < 1:
        return False, "no letters"
    for w in STRONG:
        if w in sq or w in sq1:
            return False, "profanity/slur"
    words = set(re.findall(r"[a-z]+", text.lower().translate(LEET)))
    if words & WORDS:
        return False, "profanity"
    for w in MOCK_STRONG:
        if w in sq or w in sq1:
            return False, "mocking scripture"
    if kind == "name" and (words & MOCK_HONOR_WORDS):
        return False, "mocking scripture"
    for w in IMPERSONATE:
        if w in sq:
            return False, "impersonation/brand"
    if words & IMPERSONATE_WORDS:
        return False, "impersonation/brand"
    return True, text


def approve_name(raw):
    ok, val = _content_ok(raw, MAX_NAME, allow_empty=True, kind="name")
    if not ok:
        return ok, val
    if not val or val.lower() == "anonymous":
        return True, "Anonymous"
    return True, val


def approve_request_text(raw):
    ok, val = _content_ok(raw, MAX_REQUEST, allow_empty=False, kind="request")
    if not ok:
        return ok, val
    letters = len(re.findall(r"[A-Za-z]", val))
    if letters < 8:
        return False, "too short"
    return True, val


def approve_category(raw):
    text = clean(raw).lower()
    if not text:
        return True, "other"
    if text not in CATEGORIES:
        return False, "unknown category"
    return True, text


def approve_request(name, request, category=""):
    ok, name_or_reason = approve_name(name)
    if not ok:
        return False, "name: " + name_or_reason
    ok, req_or_reason = approve_request_text(request)
    if not ok:
        return False, "request: " + req_or_reason
    ok, cat_or_reason = approve_category(category)
    if not ok:
        return False, "category: " + cat_or_reason
    return True, {"n": name_or_reason, "r": req_or_reason, "c": cat_or_reason}
