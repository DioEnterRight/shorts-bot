"""Wikimedia Commons, a few hand-picked categories, with the licence read per file from the API.

"Public domain" on Commons covers many reasons. Only CC0 and the templates in ACCEPTED are taken: they are
the author's own release, or work of a US federal agency.
"""
import html
import json
from pathlib import Path
import re
import time
from urllib.parse import quote, urlencode

from . import net
from .kinds import kind_of
from .licences import COMMONS_TEMPLATES, PD, Refused, spdx

API = "https://commons.wikimedia.org/w/api.php?"
UNITS = {
    # pdsounds.org asked every contributor to release their recording into the public domain.
    "commons-pdsounds-1": ["PDsounds.org"],
    "commons-nature-1": ["Sound effects", "Sounds of nature", "Sounds of rivers and streams", "Sounds of thunder",
                         "Sounds of rain", "Sounds of rail transport", "Sounds of bells", "Sounds of water",
                         "Sounds of road transport", "Sounds of wind", "Sounds of doors", "Sounds of footsteps", "Audio files of sound effects",
                         "Audio files of waterfalls"],
    "commons-tools-1": ["National Institute for Occupational Safety and Health sound recordings"],
}
OUT = re.compile(r"audio files of (music|speech|songs)|spoken|pronunciation|lingua libre|national anthem|disputed|"
                 r"(missing|no|without) (source|permission|licen[cs]e|author)|deletion|breastfe", re.I)
MIME = {"audio/wav": ".wav", "audio/x-wav": ".wav", "audio/x-flac": ".flac", "audio/flac": ".flac",
        "audio/mpeg": ".mp3", "application/ogg": ".ogg", "audio/ogg": ".ogg"}


def units():
    return list(UNITS)


def query(**fields):
    base = dict(action="query", format="json", formatversion=2, maxlag=5, **fields)
    carry = {}
    for _ in range(200):
        for attempt in range(6):
            data = net.read_json(API + urlencode({**base, **carry}))
            if "error" not in data:
                break
            # maxlag and "too busy" both ask for patience.
            time.sleep(10 * (attempt + 1))
        else:
            raise RuntimeError("Commons API: " + json.dumps(data["error"])[:200])
        yield from data.get("query", {}).get("pages", [])
        if "continue" not in data:
            return
        carry = data["continue"]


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
        seen = set()
        for category in UNITS[unit]:
            for page in query(generator="categorymembers", gcmtitle="Category:" + category, gcmtype="file", gcmlimit=50,
                              prop="imageinfo", iiprop="url|size|sha1|mime|extmetadata",
                              iiextmetadatafilter="License|LicenseUrl|LicenseShortName|Artist|Categories|ImageDescription"):
                key = f"commons_{page['pageid']}"
                if key in seen or key in done or (self.only and key not in self.only) or not page.get("imageinfo"):
                    continue
                seen.add(key)
                if page["imageinfo"][0]["mime"] not in MIME:
                    continue  # Photos, videos and MIDI files sit in the same categories.
                try:
                    entry, info = row(page)
                    if info["size"] > 190_000_000:
                        raise Refused("larger than a pack")
                except Refused as exc:
                    yield key, str(exc)
                    continue
                path = self.work / "download"
                path.unlink(missing_ok=True)
                try:
                    net.save(info["url"], path, size=info["size"], sha1=info["sha1"])
                except ValueError as exc:
                    yield key, f"download check failed: {exc}"
                    continue
                yield entry, path.read_bytes(), MIME[info["mime"]]
                path.unlink()
