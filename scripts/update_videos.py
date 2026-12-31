#!/usr/bin/env python3
"""Refresh the public latest-video feed using the official YouTube Data API v3."""
from __future__ import annotations

import json
import os
import re
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

CHANNEL_ID = "UCkH47sautiumhqAx98VlOiQ"
API_BASE = "https://www.googleapis.com/youtube/v3"
OUTPUT = Path("data/videos.json")
VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")

# YouTube Data API v3 does not expose the actual frame aspect ratio.
# Add IDs of vertical videos here; all other uploads are displayed as horizontal.
VERTICAL_VIDEO_IDS: set[str] = set()



class YouTubeAPIError(RuntimeError):
    pass


def api_get(resource: str, params: dict[str, str], api_key: str) -> dict:
    query = urllib.parse.urlencode({**params, "key": api_key})
    request = urllib.request.Request(
        f"{API_BASE}/{resource}?{query}",
        headers={
            "Accept": "application/json",
            "User-Agent": "PEOPLE-STATIONERY-Official-Site/2.0",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=25) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = ""
        try:
            body = json.loads(exc.read().decode("utf-8"))
            detail = body.get("error", {}).get("message", "")
        except (ValueError, AttributeError):
            pass
        raise YouTubeAPIError(
            f"YouTube API returned HTTP {exc.code}"
            + (f": {detail}" if detail else "")
        ) from exc
    except (urllib.error.URLError, TimeoutError) as exc:
        raise YouTubeAPIError(f"Network request failed: {exc}") from exc
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise YouTubeAPIError("YouTube API returned invalid JSON") from exc

    if not isinstance(payload, dict):
        raise YouTubeAPIError("Unexpected API response format")
    if "error" in payload:
        raise YouTubeAPIError(payload["error"].get("message", "YouTube API error"))
    return payload


def get_uploads_playlist_id(api_key: str) -> str:
    data = api_get(
        "channels",
        {"part": "contentDetails", "id": CHANNEL_ID},
        api_key,
    )
    items = data.get("items", [])
    if not items or items[0].get("id") != CHANNEL_ID:
        raise YouTubeAPIError("The configured channel could not be found")
    playlist_id = (
        items[0].get("contentDetails", {})
        .get("relatedPlaylists", {})
        .get("uploads", "")
    )
    if not playlist_id:
        raise YouTubeAPIError("The channel uploads playlist was not returned")
    return playlist_id


def extract_videos(payload: dict) -> list[dict]:
    items = payload.get("items")
    if not isinstance(items, list):
        raise YouTubeAPIError("The playlist response has no items array")

    videos = []
    seen = set()
    for item in items:
        snippet = item.get("snippet") or {}
        details = item.get("contentDetails") or {}
        video_id = details.get("videoId")
        title = snippet.get("title")
        published = snippet.get("publishedAt")

        if not isinstance(video_id, str) or not VIDEO_ID_RE.fullmatch(video_id):
            continue
        if video_id in seen or not isinstance(title, str) or not title.strip():
            continue
        try:
            datetime.fromisoformat(published.replace("Z", "+00:00"))
        except (AttributeError, ValueError):
            continue

        thumbnails = snippet.get("thumbnails") or {}
        thumbnail = next(
            (thumbnails.get(size, {}).get("url") for size in
             ("maxres", "high", "medium", "default")
             if thumbnails.get(size, {}).get("url")),
            f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
        )
        is_short = is_shorts_video(video_id)
        videos.append({
            "id": video_id,
            "title": title.strip(),
            "published": published,
            "url": (
                f"https://www.youtube.com/shorts/{video_id}"
                if is_short else f"https://www.youtube.com/watch?v={video_id}"
            ),
            "thumbnail": thumbnail,
            "format": "vertical" if is_short else "horizontal",
        })
        seen.add(video_id)
        if len(videos) == 4:
            break

    if not videos:
        raise YouTubeAPIError(
            "No valid public videos were returned; existing data was preserved"
        )
    return videos


def write_atomically(videos: list[dict]) -> bool:
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    content = json.dumps(videos, ensure_ascii=False, indent=2) + "\n"
    if OUTPUT.exists() and OUTPUT.read_text(encoding="utf-8") == content:
        print("Feed is already up to date.")
        return False

    temp_name = None
    try:
        with tempfile.NamedTemporaryFile(
            "w", encoding="utf-8", dir=OUTPUT.parent,
            prefix=".videos-", suffix=".tmp", delete=False
        ) as temp:
            temp.write(content)
            temp.flush()
            os.fsync(temp.fileno())
            temp_name = temp.name
        os.replace(temp_name, OUTPUT)
    finally:
        if temp_name and os.path.exists(temp_name):
            os.unlink(temp_name)
    print(f"Validated and saved {len(videos)} videos.")
    return True


def main() -> int:
    api_key = os.environ.get("YOUTUBE_API_KEY", "").strip()
    if not api_key:
        print(
            "::error::Missing YOUTUBE_API_KEY. Add it as a repository Actions secret.",
            file=sys.stderr,
        )
        return 1

    try:
        playlist_id = get_uploads_playlist_id(api_key)
        payload = api_get(
            "playlistItems",
            {
                "part": "snippet,contentDetails",
                "playlistId": playlist_id,
                "maxResults": "10",
            },
            api_key,
        )
        videos = extract_videos(payload)
        write_atomically(videos)
    except YouTubeAPIError as exc:
        print(f"::error::{exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
