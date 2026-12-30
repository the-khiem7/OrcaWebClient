"""Render the launcher sketch board to WebP with headless Edge.

Run from the repository root:

    uvx --from playwright --with pillow python design/launcher/board/render.py [--only A-list] [--overviews-only]

Serves the repository root on 127.0.0.1 (the board links ../../../app/icons/icon.svg), opens the
board in headless Edge through Playwright (the Edge already installed, nothing is downloaded),
and writes:
  renders/overview-<A|B|C>-<light|dark>.webp   one sheet per direction and theme
  renders/system-<light|dark>.webp             tokens and icon set
  renders/frames/<dir>-<screen>-<size>-<theme>.webp   one file per frame
Playwright uses a temporary browser profile and removes it when the browser closes.
"""
import argparse
import functools
import http.server
import io
import pathlib
import socketserver
import sys
import threading

from PIL import Image
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = HERE / "renders"
FRAMES = OUT / "frames"
BOARD = "/design/launcher/board/index.html"


def save_webp(png: bytes, path: pathlib.Path) -> int:
    img = Image.open(io.BytesIO(png)).convert("RGB")
    img.save(path, "WEBP", lossless=True, method=4)
    return path.stat().st_size


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(Quiet, directory=str(ROOT))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="render frames whose id starts with this text")
    ap.add_argument("--overviews-only", action="store_true")
    args = ap.parse_args()
    FRAMES.mkdir(parents=True, exist_ok=True)
    httpd, base = serve()
    total = 0
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="msedge", headless=True)
            page = browser.new_page(viewport={"width": 1600, "height": 1000}, device_scale_factor=1)
            page.emulate_media(reduced_motion="no-preference", color_scheme="light")

            def load(query: str):
                page.goto(f"{base}{BOARD}?{query}&still=1")
                page.wait_for_function("window.__boardReady === true")
                page.evaluate("document.fonts.ready")
                page.wait_for_timeout(250)

            if not args.only:
                for d in "ABC":
                    for th in ("light", "dark"):
                        load(f"view=overview&dir={d}&theme={th}&scale=0.3")
                        out = OUT / f"overview-{d}-{th}.webp"
                        total += save_webp(page.screenshot(full_page=True), out)
                        print(out.relative_to(ROOT))
                load("theme=both&dir=A&scale=1")
                for th in ("light", "dark"):
                    out = OUT / f"system-{th}.webp"
                    total += save_webp(page.locator(f'[data-frame="system-{th}"]').screenshot(), out)
                    print(out.relative_to(ROOT))
            if args.overviews_only:
                return 0
            load("theme=both&dir=all&scale=1")
            frames = page.locator(".screen[data-frame]:not(.sys)")
            n = frames.count()
            for i in range(n):
                el = frames.nth(i)
                fid = el.get_attribute("data-frame")
                if args.only and not fid.startswith(args.only):
                    continue
                el.scroll_into_view_if_needed()
                out = FRAMES / f"{fid}.webp"
                total += save_webp(el.screenshot(), out)
            print(f"{n} frames in {FRAMES.relative_to(ROOT)}")
            browser.close()
    finally:
        httpd.shutdown()
    size = sum(f.stat().st_size for f in OUT.rglob("*.webp"))
    print(f"renders total {size / 1024 / 1024:.2f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
