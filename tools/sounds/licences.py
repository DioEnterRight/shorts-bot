"""The gate. A clip enters a public pack only with a known free licence and the evidence for it.

Uploads cannot be taken back, so everything here refuses by default. A licence is matched as an exact
address or code. A name that merely contains "zero" or "public domain" proves nothing.
"""
import re

CC0 = "CC0-1.0"
PDM = "PDM-1.0"
PD = "Public-Domain"
FREE = {
    "creativecommons.org/publicdomain/zero/1.0": CC0,
    "creativecommons.org/publicdomain/mark/1.0": PDM,
    "unlicense.org": "Unlicense",
    **{f"creativecommons.org/licenses/by/{v}": f"CC-BY-{v}" for v in ("2.0", "2.5", "3.0", "4.0")},
}
# Sources cleared by a person, with the reason. Everything else is refused, whatever its metadata claims.
SOURCES = {
    "kenney": "Kenney's own licence file in each pack says CC0.",
    "opengameart": "Project manifest of 18 December 2026, checked page by page.",
    "freesound": "Project manifest of 18 December 2026, checked page by page.",
    "original": "Made by this project.",
    "fsd50k": "Per-clip licence in the official FSD50K metadata on Zenodo.",
    "archive": "Listed items only. The licence is read again from the item metadata at intake.",
    "packs": "Listed packs only. Each ships its own licence notice.",
    "fma": "Listed tracks only (ingest/lists). The licence is read again from the track's own page at intake.",
    "incompetech": "Kevin MacLeod's own site, CC BY 4.0 for every track, read again from the site at intake.",
    "zenodo": "Two listed records of Indian instruments, CC BY 4.0, read again from the record page at intake.",
    "commons": "Per-file licence from the Wikimedia Commons API.",
}
# Commons names the reason for "public domain" in a template category. Only these are taken.
COMMONS_TEMPLATES = {"PD-self", "PD-author", "PD US HHS CDC NIOSH"}
LEGACY = {"kenney", "opengameart", "freesound", "original"}


class Refused(ValueError):
    """The clip stays out. The message is the reason stored in the receipt."""


def normal(url):
    url = re.sub(r"^https?://(www\.)?", "", str(url or "").strip().lower())
    url = re.sub(r"/(legalcode|deed)(\.[a-z_-]+)?$", "", url.rstrip("/"))
    return url.rstrip("/")


def spdx(url):
    """Return the licence code for an exact licence address, or refuse."""
    code = FREE.get(normal(url))
    if not code:
        raise Refused(f"licence not cleared: {url or 'none given'}")
    return code


def needs_credit(code):
    return str(code).startswith("CC-BY-")


def _text(value):
    return isinstance(value, str) and bool(value.strip())


def credit(row):
    """The line a film has to show. Empty when the licence asks for none."""
    if not needs_credit(row.get("license")):
        return ""
    if row.get("credit_line"):
        return row["credit_line"]
    return f'"{row["name"]}" by {row["author"]} ({row["url"]}), {row["license"]}, {row["license_url"]}'


def clear(row):
    """Pass a row whose own evidence supports its licence. Raise Refused otherwise."""
    source, code = row.get("source"), row.get("license")
    if source not in SOURCES:
        raise Refused(f"source not cleared: {source}")
    if source in LEGACY and "evidence" not in row:
        if code != CC0:
            raise Refused(f"licence not cleared: {code}")
        return row
    if not _text(row.get("url")) or not row["url"].startswith("https://"):
        raise Refused("no source page")
    evidence = row.get("evidence")
    if not isinstance(evidence, dict) or not _text(evidence.get("where")) or not _text(evidence.get("says")):
        raise Refused("no licence evidence")
    if code == PD:
        # No single address exists for these. The Commons adapter names the exact template it accepts.
        if source != "commons" or evidence["says"] not in COMMONS_TEMPLATES:
            raise Refused("public domain claim without an accepted template")
    elif spdx(evidence["says"]) != code or normal(row.get("license_url")) != normal(evidence["says"]):
        raise Refused("licence and evidence disagree")
    if needs_credit(code) and (not all(_text(row.get(k)) for k in ("author", "name", "license_url"))
                              or row["author"].strip().lower() in {"unknown", "anonymous"}):
        raise Refused("credit needs author, title and licence link")
    line = row.get("credit_line")
    if needs_credit(code) and line and not (row["author"] in line and row["name"] in line
                                            and normal(row["license_url"]) in line.lower()):
        raise Refused("the source's credit line lacks author, title or licence link")
    return row
