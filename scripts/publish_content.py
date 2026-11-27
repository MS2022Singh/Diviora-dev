#!/usr/bin/env python3
"""
DIVIORA content publisher: turns a folder on your computer into online content for every DIVIORA app.

  python3 publish_content.py --source "D:\\My Media" --site "D:\\diviora-content" \
      --base-url https://ms2022singh.github.io/diviora-content/ --name "DIVIORA Featured" --push

What it does (your original files are never modified):
  1. Scans --source (all subfolders) for audio and video files.
  2. Copies them into --site/media/ with web-safe names (only new or changed files are copied).
  3. Removes files from --site/media/ that you deleted from --source.
  4. Writes --site/catalog.json: titles/artists/albums from file tags (needs ffprobe) or from file names
     ("Artist - Title.mp3"); one album and playlist per folder; folder.jpg/cover.jpg becomes the artwork.
  5. With --push: git commit + push in --site, so GitHub Pages publishes it and every app updates within an hour.

DIVIORA has no size or count limit. Only the host may (GitHub Pages: 100 MB per file, ~1 GB per site).
--allow-download lets users save items for offline playback; leave it off to keep streaming only.
Item ids come from the file's path, so favourites and schedules survive re-runs. Renaming or moving a file gives it a new id.
Only standard Python 3.8+ is required. ffprobe (from FFmpeg) is optional and improves titles and durations.
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, unicodedata
from datetime import datetime
from pathlib import Path

AUDIO = {".mp3", ".m4a", ".aac", ".wav", ".flac", ".ogg", ".opus", ".aif", ".aiff"}
VIDEO = {".mp4", ".m4v", ".webm", ".mkv", ".mov"}
DESKTOP_OK = {".mp3", ".m4a", ".aac", ".wav", ".aif", ".aiff", ".mp4", ".m4v"}
ART = ("folder.jpg", "cover.jpg", "folder.png", "cover.png", "front.jpg")
GITHUB_FILE_LIMIT = 100 * 1024 * 1024


def slug(text: str) -> str:
    t = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    t = re.sub(r"[^A-Za-z0-9._-]+", "-", t).strip("-._").lower()
    return t or "file"


def probe(path: Path) -> dict:
    """Tags and duration via ffprobe, if installed."""
    if not shutil.which("ffprobe"):
        return {}
    try:
        out = subprocess.run(["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", str(path)],
                             capture_output=True, text=True, timeout=30).stdout
        fmt = json.loads(out or "{}").get("format", {})
        tags = {k.lower(): v for k, v in (fmt.get("tags") or {}).items()}
        dur = float(fmt.get("duration") or 0)
        return {"title": tags.get("title"), "artist": tags.get("artist") or tags.get("album_artist"),
                "album": tags.get("album"), "durationMs": int(dur * 1000) if dur > 0 else 0}
    except Exception:
        return {}


def from_name(stem: str):
    """'Artist - Title' → (artist, title); otherwise (None, cleaned stem)."""
    s = re.sub(r"[_]+", " ", stem).strip()
    s = re.sub(r"^\d{1,3}[ .-]+", "", s)  # leading track numbers
    if " - " in s:
        a, t = s.split(" - ", 1)
        return a.strip() or None, t.strip() or s
    return None, s


def main():
    ap = argparse.ArgumentParser(description="Publish a media folder as DIVIORA online content.")
    ap.add_argument("--source", required=True, help="Your folder with audio/video (subfolders allowed)")
    ap.add_argument("--site", required=True, help="Local clone of your public content repo (e.g. diviora-content)")
    ap.add_argument("--base-url", default="", help="Public address of --site, e.g. https://ms2022singh.github.io/diviora-content/")
    ap.add_argument("--relative-urls", action="store_true",
                    help="Secure server mode: write relative URLs (media/...) for the DIVIORA Worker, which signs them per request")
    ap.add_argument("--name", default="DIVIORA Featured", help="Section title users see")
    ap.add_argument("--push", action="store_true", help="git commit and push --site after building")
    ap.add_argument("--allow-download", action="store_true", help="Let users save items for offline playback (default: stream only)")
    ap.add_argument("--dry-run", action="store_true", help="Show what would happen without copying anything")
    a = ap.parse_args()

    src, site = Path(a.source).expanduser().resolve(), Path(a.site).expanduser().resolve()
    if a.relative_urls:
        base = ""
    else:
        if not a.base_url:
            sys.exit("ERROR: give --base-url https://... (public hosting) or --relative-urls (secure Worker server)")
        base = a.base_url if a.base_url.endswith("/") else a.base_url + "/"
        if not base.startswith("https://"):
            sys.exit("ERROR: --base-url must start with https://")
    if not src.is_dir():
        sys.exit(f"ERROR: source folder not found: {src}")
    if site == src or src in site.parents:
        sys.exit("ERROR: --site must be a different folder from --source (not inside it)")
    media_dir = site / "media"
    on_github = ".github.io/" in base  # GitHub Pages has its own limits; DIVIORA itself has none.

    files = sorted(p for p in src.rglob("*") if p.is_file() and p.suffix.lower() in AUDIO | VIDEO and not p.name.startswith("."))
    if not files:
        sys.exit(f"ERROR: no audio/video files found in {src}")

    items, playlists, wanted, warnings = [], {}, set(), []
    total = 0
    for f in files:
        rel = f.relative_to(src)
        rel_web = Path(*[slug(part) for part in rel.parent.parts], slug(f.stem) + f.suffix.lower())
        dest = media_dir / rel_web
        wanted.add(dest.resolve())
        size = f.stat().st_size
        total += size
        if on_github and size > GITHUB_FILE_LIMIT:
            warnings.append(f"{rel}: {size // (1024*1024)} MB: GitHub Pages refuses files over 100 MB (DIVIORA has no limit; use R2/S3 or your own server for this file)")
        if f.suffix.lower() not in DESKTOP_OK:
            warnings.append(f"{rel}: {f.suffix} plays on Android but not on the desktop app (use MP3/M4A/MP4 for both)")
        if not a.dry_run:
            dest.parent.mkdir(parents=True, exist_ok=True)
            if not dest.exists() or dest.stat().st_size != size or dest.stat().st_mtime < f.stat().st_mtime:
                shutil.copy2(f, dest)
        tags = probe(f)
        artist_n, title_n = from_name(f.stem)
        folder = rel.parent.parts[0] if rel.parent.parts else a.name
        album = tags.get("album") or (" / ".join(rel.parent.parts) if rel.parent.parts else a.name)
        item = {
            "id": hashlib.sha1(rel.as_posix().lower().encode()).hexdigest()[:12],
            "type": "video" if f.suffix.lower() in VIDEO else "audio",
            "title": tags.get("title") or title_n,
            "url": base + "media/" + rel_web.as_posix(),
            "album": album,
        }
        if tags.get("artist") or artist_n:
            item["artist"] = tags.get("artist") or artist_n
        if tags.get("durationMs"):
            item["durationMs"] = tags["durationMs"]
        for art_name in ART:
            art = f.parent / art_name
            if art.exists():
                art_web = Path(*[slug(p) for p in rel.parent.parts], "artwork" + art.suffix.lower())
                if not a.dry_run:
                    (media_dir / art_web).parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(art, media_dir / art_web)
                wanted.add((media_dir / art_web).resolve())
                item["artwork"] = base + "media/" + art_web.as_posix()
                break
        items.append(item)
        playlists.setdefault(folder, []).append(item["id"])

    # Remove files you deleted from the source (only inside site/media, which this script owns).
    removed = 0
    if media_dir.exists() and not a.dry_run:
        for p in sorted(media_dir.rglob("*"), reverse=True):
            if p.is_file() and p.resolve() not in wanted:
                p.unlink(); removed += 1
            elif p.is_dir() and not any(p.iterdir()):
                p.rmdir()

    catalog = {
        "version": 1,
        "name": a.name,
        "description": f"Published {datetime.now():%Y-%m-%d %H:%M} from {src.name}",
        "allowDownload": bool(a.allow_download),
        "items": items,
        "playlists": [{"id": slug(k), "title": k, "itemIds": v} for k, v in playlists.items() if len(playlists) > 1 or k != a.name],
    }
    text = json.dumps(catalog, indent=2, ensure_ascii=False)
    if not a.dry_run:
        site.mkdir(parents=True, exist_ok=True)
        (site / "catalog.json").write_text(text + "\n", encoding="utf-8")
        (site / ".nojekyll").touch()  # GitHub Pages: serve files as-is

    for w in warnings:
        print("WARN ", w)
    print(f"{len(items)} items ({sum(i['type']=='audio' for i in items)} audio, {sum(i['type']=='video' for i in items)} video), "
          f"{len(catalog['playlists'])} playlists, {total / 1e6:.1f} MB, {removed} old file(s) removed")
    if on_github and total > 900 * 1024 * 1024:
        print("WARN  GitHub Pages sites should stay under 1 GB in total; for unlimited size use Cloudflare R2 / S3 / your own server (guide §0b Part 7)")
    print("Downloads for users:", "ALLOWED (offline save)" if a.allow_download else "OFF (stream only)")
    print("Catalog URL:", (base + "catalog.json") if base else "<your Worker address>/catalog.json (upload this folder to the private R2 bucket)")

    if a.push and not a.dry_run:
        if not (site / ".git").exists():
            sys.exit("ERROR: --site is not a git clone; clone your content repo first (see the guide)")
        subprocess.run(["git", "-C", str(site), "add", "-A"], check=True)
        if subprocess.run(["git", "-C", str(site), "diff", "--cached", "--quiet"]).returncode == 0:
            print("Nothing changed; nothing to publish.")
            return
        subprocess.run(["git", "-C", str(site), "commit", "-q", "-m", f"Content update {datetime.now():%Y-%m-%d %H:%M}"], check=True)
        subprocess.run(["git", "-C", str(site), "push", "-q"], check=True)
        print("Published. GitHub Pages updates in about a minute; apps pick it up within an hour (or on next start).")


if __name__ == "__main__":
    main()
