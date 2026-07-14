# Podcast Hider for Amazon Music

A minimal Manifest V3 extension for Chrome and Brave. It hides Amazon Music's
Podcasts navigation, featured podcast hero, and podcast recommendation rows.
Podcast pages remain available through direct links.

This is an independent extension and is not affiliated with or endorsed by
Amazon.

## Support

Report problems through [GitHub Issues](https://github.com/tylerlaprade/podcast-hider-for-amazon-music/issues).
Do not include account details, listening history, or screenshots containing
personal information.

## Install in Brave

1. Open `brave://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Choose this `amazon-music-hide-podcast-suggestions` folder.
5. Reload `https://music.amazon.com/`.

## Install in Chrome

Follow the same steps at `chrome://extensions`.

## Permissions

The extension has access only to `https://music.amazon.com/*`. It reads page
structure locally to identify podcast navigation and promotional content, then
hides that podcast content. Music heroes and music recommendations remain
untouched. Website content is processed only in the browser and is never
retained or transmitted.

## License

Copyright (C) 2026 Tyler Laprade. Licensed under the
[GNU General Public License v3.0](LICENSE).
