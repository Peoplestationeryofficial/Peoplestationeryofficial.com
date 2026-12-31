import unittest

from scripts.update_videos import YouTubeAPIError, extract_videos


def make_item(video_id, title, published):
    return {
        "snippet": {
            "title": title,
            "publishedAt": published,
            "thumbnails": {"medium": {"url": f"https://img.example/{video_id}.jpg"}},
        },
        "contentDetails": {"videoId": video_id},
    }


class ExtractVideosTests(unittest.TestCase):
    def test_extracts_latest_four_in_source_order(self):
        items = [
            make_item(f"abcdefghi{i:02d}", f"Video {i}", "2026-12-30T09:00:00Z")
            for i in range(6)
        ]
        videos = extract_videos({"items": items})
        self.assertEqual(len(videos), 4)
        self.assertEqual(videos[0]["title"], "Video 0")
        self.assertEqual(videos[0]["url"], "https://www.youtube.com/watch?v=abcdefghi00")
        self.assertEqual(videos[0]["thumbnail"], "https://img.example/abcdefghi00.jpg")
        self.assertEqual(videos[0]["format"], "horizontal")

    def test_skips_invalid_and_duplicate_items(self):
        good = make_item("abcdefghijk", "Good", "2026-12-30T09:00:00Z")
        duplicate = make_item("abcdefghijk", "Duplicate", "2026-12-29T09:00:00Z")
        invalid = make_item("bad", "Invalid ID", "2026-12-29T09:00:00Z")
        videos = extract_videos({"items": [invalid, good, duplicate]})
        self.assertEqual([video["title"] for video in videos], ["Good"])

    def test_rejects_empty_result(self):
        with self.assertRaises(YouTubeAPIError):
            extract_videos({"items": []})


if __name__ == "__main__":
    unittest.main()
