#!/usr/bin/env python3
"""
Validate OpenGraph & Twitter Card meta tags and og:image dimensions (< 300 KB, 1200x630).

Usage:
  python scripts/check_og.py https://trustx-ai.web.app/
  python scripts/check_og.py --html-file frontend/index.html --public-dir frontend/public
"""

import argparse
import io
import sys
import urllib.request
from html.parser import HTMLParser
from pathlib import Path
from typing import Dict, Optional

from PIL import Image


REQUIRED_OG = ("og:title", "og:description", "og:image", "og:url", "og:type")
REQUIRED_TWITTER = ("twitter:card", "twitter:title", "twitter:description", "twitter:image")


class MetaTagParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.meta: Dict[str, str] = {}
        self.title: Optional[str] = None
        self._in_title = False

    def handle_starttag(self, tag: str, attrs) -> None:
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        if tag.lower() == "title":
            self._in_title = True
        elif tag.lower() == "meta":
            key = attr_map.get("property") or attr_map.get("name")
            if key and "content" in attr_map:
                self.meta[key.lower()] = attr_map["content"]

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "title":
            self._in_title = False

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title = (self.title or "") + data


def fetch_bytes(url: str, user_agent: str = "WhatsApp/2.23.20.0") -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": user_agent})
    with urllib.request.urlopen(req, timeout=15) as resp:
        return resp.read()


def validate_html(
    html_text: str,
    public_dir: Optional[Path] = None,
    user_agent: str = "WhatsApp/2.23.20.0",
) -> Dict[str, object]:
    parser = MetaTagParser()
    parser.feed(html_text)
    meta = parser.meta

    missing = [k for k in (*REQUIRED_OG, *REQUIRED_TWITTER) if not meta.get(k)]
    if missing:
        raise ValueError(f"Missing required OpenGraph/Twitter tags: {', '.join(missing)}")

    if meta.get("twitter:card") != "summary_large_image":
        raise ValueError(f"Expected twitter:card=summary_large_image, got {meta.get('twitter:card')!r}")

    og_image_url = meta["og:image"]
    if not og_image_url.startswith("https://"):
        raise ValueError(f"og:image must be an absolute HTTPS URL, got {og_image_url!r}")

    img_bytes: Optional[bytes] = None
    if public_dir is not None:
        rel_path = og_image_url.split("://", 1)[-1].split("/", 1)[-1]
        candidate = public_dir / rel_path
        if candidate.is_file():
            img_bytes = candidate.read_bytes()

    if img_bytes is None:
        img_bytes = fetch_bytes(og_image_url, user_agent=user_agent)

    if len(img_bytes) > 300 * 1024:
        raise ValueError(f"og:image exceeds 300 KB ({len(img_bytes) / 1024:.1f} KB)")

    with Image.open(io.BytesIO(img_bytes)) as img:
        width, height = img.size

    if (width, height) != (1200, 630):
        raise ValueError(f"Expected og:image dimensions 1200x630, got {width}x{height}")

    return {
        "title": parser.title,
        "og_title": meta["og:title"],
        "og_description": meta["og:description"],
        "og_image": og_image_url,
        "image_dimensions": f"{width}x{height}",
        "image_kb": round(len(img_bytes) / 1024, 1),
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="Validate OpenGraph preview tags and image dimensions.")
    ap.add_argument("url", nargs="?", help="Target HTTPS URL to inspect")
    ap.add_argument("--html-file", type=Path, help="Local HTML file to validate")
    ap.add_argument("--public-dir", type=Path, help="Optional local public asset root for offline image checks")
    args = ap.parse_args()

    if args.html_file:
        html_text = args.html_file.read_text(encoding="utf-8")
    elif args.url:
        html_text = fetch_bytes(args.url).decode("utf-8", errors="replace")
    else:
        ap.error("Provide either a URL or --html-file.")

    summary = validate_html(html_text, public_dir=args.public_dir)
    print("OG validation passed:", summary)
    return 0


if __name__ == "__main__":
    sys.exit(main())
