"""Wikimedia Commons: CLOSED since 24 December 2026. commons.wikimedia.org/robots.txt closes /w/, where the API is.

Nothing here asks the site any more: there are no units, and candidates() refuses. The file stays because the
licence rules below explain the few files taken before, whose receipts name them.

"Public domain" on Commons covers many reasons. Only CC0 and the templates in COMMONS_TEMPLATES are taken: they are
the author's own release, or work of a US federal agency.
"""
import html
from pathlib import Path
import re
from urllib.parse import quote

from .kinds import kind_of
from .licences import COMMONS_TEMPLATES, PD, Refused, spdx
from .robots import Closed

OUT = re.compile(r"audio files of (music|speech|songs)|spoken|pronunciation|lingua libre|national anthem|disputed|"
                 r"(missing|no|without) (source|permission|licen[cs]e|author)|deletion|breastfe", re.I)


def units():
    return []


def plain(value, limit=300):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", " ", str(value or ""))).split())[:limit]


def licence(meta):
    """Return (code, what the page says) from the file's own metadata, or refuse."""
    says = {k: str(v.get("value", "")) for k, v in meta.items()}
    categories = says.get("Categories", "").split("|")
    if any(OUT.search(c) for c in categories):
        raise Refused("music, speech or disputed file")
    if says.get("License") == "cc0" or says.get("License", "").startswith("cc-by-"):
        # spdx() refuses the share-alike, non-commercial and no-derivatives versions.
        return spdx(says.get("LicenseUrl")), says["LicenseUrl"]
    if says.get("License") == "pd":
        for c in categories:
            if c in COMMONS_TEMPLATES:
                return PD, c
    raise Refused(f"licence not cleared: {says.get('LicenseShortName') or 'none given'}")


def row(page):
    info = page["imageinfo"][0]
    meta = info["extmetadata"]
    code, says = licence(meta)
    name = re.sub(r"\.\w+$", "", page["title"].split(":", 1)[1]).replace("_", " ")
    text = plain(meta.get("ImageDescription", {}).get("value"), 2000)
    user = re.search(r"User tags (.*?) (Type|PDSounds record|Comment)\b", text)
    comment = re.search(r"Comment (.*)", text)
    if "PDSounds record" in text:
        text = comment[1] if comment else ""
    tags = [t.strip().lower() for t in user[1].split(",")] if user else []
    for c in meta["Categories"]["value"].split("|"):
        found = re.match(r"(?:Sounds?|Audio files) (?:of|about|relating to|created by) (.+)", c)
        if found:
            tags.append(found[1].lower())
    tags = [t for t in dict.fromkeys(tags + re.findall(r"[a-z]{3,}", name.lower())) if t]
    page_url = "https://commons.wikimedia.org/wiki/" + quote(page["title"].replace(" ", "_"))
    return dict(id=f"commons_{page['pageid']}", source="commons", name=name, description=text[:300], tags=tags[:25],
                author=plain(meta.get("Artist", {}).get("value"), 80) or "Unknown", url=page_url, license=code,
                license_url=says if says.startswith("http") else page_url,
                kind=kind_of([], tags, float(info.get("duration") or 0)),
                evidence={"where": page_url + " extmetadata", "says": says}), info


class Source:
    name = "commons"

    def __init__(self, work, only=None, whole=True):
        self.work, self.only = Path(work), only

    def candidates(self, unit, done=()):
        raise Closed("Wikimedia Commons closes its API to robots")
        yield
