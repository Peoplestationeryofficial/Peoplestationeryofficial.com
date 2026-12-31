# YouTube video feed setup

The official site refreshes `data/videos.json` through GitHub Actions.

## Data source

The updater uses the official YouTube Data API v3. It:
1. Resolves the channel's uploads playlist from the configured channel ID.
2. Reads the playlist's newest entries.
3. Validates video IDs, titles, and publication timestamps.
4. Builds the same JSON shape consumed by `assets/js/main.js`.
5. Replaces the JSON atomically only after a valid result is ready.

If the API request fails or returns no valid videos, the existing JSON is left untouched and the workflow fails visibly.

## One-time repository setup

1. In Google Cloud, create a project and enable **YouTube Data API v3**.
2. Create an API key for that project. Restrict the key to YouTube Data API v3 where possible.
3. In this GitHub repository, open **Settings → Secrets and variables → Actions**.
4. Create a repository secret named exactly `YOUTUBE_API_KEY` and paste the API key as its value.
5. Run **Actions → Update latest YouTube videos → Run workflow** once to test.

The key belongs only in GitHub Actions Secrets. Do not commit it to the repository or place it in site JavaScript.

## Scheduling

The workflow intentionally exposes `workflow_dispatch` only. The existing external cron service can continue calling GitHub's workflow-dispatch endpoint; no schedule change is required there.

## Local validation

Run the standard-library tests with:

```sh
python -m unittest discover -s tests -v
```
