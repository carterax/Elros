#!/usr/bin/env python3
"""Inline every remote <img> in an HTML report as a data URI.

usage: python3 embed.py report.src.html report.html

Mobbin image links expire after 30 days and published pages block outside
images, so the report has to carry its own pixels.
"""
import base64
import re
import sys
import urllib.request

LIMIT = 15 * 1024 * 1024  # published pages cap at 16 MB
IMG = re.compile(r"""(<img\b[^>]*?\bsrc=)(["'])(https?://[^"']+)\2""", re.I)


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as res:
        kind = res.headers.get_content_type()
        if not kind.startswith("image/"):
            raise ValueError(f"got {kind}, not an image")
        return f"data:{kind};base64,{base64.b64encode(res.read()).decode()}"


def main(src, out):
    html = open(src, encoding="utf-8").read()
    urls = sorted({m.group(3) for m in IMG.finditer(html)})
    if not urls:
        sys.exit(f"no remote <img> found in {src}")
    cache, failed = {}, []
    for url in urls:
        try:
            cache[url] = fetch(url)
        except Exception as err:  # report every bad link, not just the first
            failed.append(f"  {url}  ({err})")
    if failed:
        sys.exit("could not download:\n" + "\n".join(failed))
    html = IMG.sub(lambda m: f"{m.group(1)}{m.group(2)}{cache[m.group(3)]}{m.group(2)}", html)
    size = len(html.encode("utf-8"))
    open(out, "w", encoding="utf-8").write(html)
    print(f"{len(urls)} images inlined, {size / 1048576:.1f} MB -> {out}")
    if size > LIMIT:
        sys.exit("over 15 MB: cut screens and run again")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
