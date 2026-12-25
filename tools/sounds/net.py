"""Polite downloads: one request at a time per site, a pause between them, a retry when a site asks for it."""
import hashlib
import json
from pathlib import Path
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener, urlopen

from . import robots

AGENT = "sound-library-intake/1.0"
# Seconds between requests, or more where robots.txt asks for more. Zenodo asks for 10; the others publish no figure.
PAUSE = {"zenodo.org": 10, "archive.org": 1.5, "freemusicarchive.org": 1, "files.freemusicarchive.org": 1,
         "incompetech.com": 1}
_last = {}


class _Redirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        robots.require(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _open(url, start=None, stop=None, timeout=120, own=False):
    """own=True is for the release files of our own repo, which are not somebody else's site."""
    if not url.startswith("https://"):
        raise ValueError("HTTPS only")
    host = urlsplit(url).hostname
    pause = PAUSE.get(host, .3) if own else max(PAUSE.get(host, .3), robots.require(url))
    ask = urlopen if own else build_opener(_Redirects).open
    headers = {"User-Agent": AGENT, "Accept-Encoding": "identity"}
    if start is not None:
        headers["Range"] = f"bytes={start}-" + ("" if stop is None else str(stop - 1))
    for attempt in range(6):
        time.sleep(max(0, _last.get(host, -1e9) + pause - time.monotonic()))
        _last[host] = time.monotonic()
        try:
            response = ask(Request(url, headers=headers), timeout=timeout)
            if start is not None and response.status != 206:
                response.close()
                raise ValueError("The server ignored the byte range")
            return response
        except HTTPError as exc:
            if exc.code in {404, 410}:
                raise ValueError("the file is gone") from exc
            if exc.code not in {429, 500, 502, 503, 504} or attempt == 5:
                raise
            wait = exc.headers.get("Retry-After", "")
            time.sleep(min(600, int(wait) if wait.isdigit() else 15 * 2 ** attempt))
        except (URLError, TimeoutError, ConnectionError):
            if attempt == 5:
                raise
            time.sleep(5 * 2 ** attempt)


def read(url, start=None, stop=None, limit=64 * 1024 ** 2):
    for attempt in range(4):
        with _open(url, start, stop) as response:
            data = response.read(limit + 1)
        if len(data) > limit:
            raise ValueError("Response exceeds the size limit")
        if start is None or stop is None or len(data) == stop - start:
            return data
    raise ValueError("Short response")


def read_json(url):
    return json.loads(read(url))


def digest(path, algorithm):
    with Path(path).open("rb") as f:
        return hashlib.file_digest(f, algorithm).hexdigest()


def save(url, path, *, size=None, limit=4 * 1024 ** 3, own=False, **expected):
    """Download to path, picking up a broken transfer where it stopped. Pass md5=, sha1= or sha256= to verify.

    Without a known size, the length that the server announces is the one the file must have.
    """
    path = Path(path)
    (algorithm, wanted), = expected.items() or [("sha256", None)]
    if path.exists() and wanted and digest(path, algorithm) == wanted:
        return path
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(path.name + ".part")
    if not size:
        part.unlink(missing_ok=True)
    for attempt in range(12):
        have = part.stat().st_size if part.exists() else 0
        if size and have >= size:
            break
        try:
            with _open(url, have if have else None, own=own) as response, part.open("ab" if have else "wb") as f:
                announced = response.headers.get("Content-Length", "")
                if not size and not have and announced.isdigit():
                    size = int(announced)
                    if size > limit:
                        raise ValueError("Download exceeds the size limit")
                while chunk := response.read(1024 ** 2):
                    have += len(chunk)
                    if have > (size or limit):
                        raise ValueError("Download exceeds the size limit")
                    f.write(chunk)
        except OSError:
            if attempt == 11 or not size:
                raise
            time.sleep(10)
            continue
        if not size:
            break
    if (size and part.stat().st_size != size) or (wanted and digest(part, algorithm) != wanted):
        part.unlink()
        raise ValueError("Download failed its check: " + path.name)
    part.replace(path)
    return path
