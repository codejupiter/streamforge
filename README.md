# StreamForge

StreamForge is a TypeScript toolkit for parsing, validating, and generating M3U, M3U8, IPTV, and HLS playlists.

It is designed as a clean-room project: same broad problem space as existing playlist libraries, but with a stronger focus on HLS tags, validation, CLI workflows, and testable structured output.

## Features

- Parse classic IPTV `#EXTINF` entries.
- Parse HLS master playlist variants from `#EXT-X-STREAM-INF`.
- Preserve unknown HLS tags instead of throwing data away.
- Generate playlists back to text.
- Validate duplicate URLs, missing headers, dangling tags, malformed durations, and weak URLs.
- Parse XMLTV guides and enrich playlist channels with upcoming programmes.
- Use as a library or CLI.

## Install

```bash
npm install
npm run build
```

## CLI

```bash
npm run build
node dist/cli.js parse samples/master.m3u8
node dist/cli.js validate samples/iptv.m3u
node dist/cli.js format samples/iptv.m3u
node dist/cli.js epg samples/iptv.m3u samples/guide.xml
```

## Browser Demo

```bash
npm run demo
```

Open the local Vite URL and inspect playlists with optional XMLTV enrichment.

## Library Usage

```ts
import { enrichPlaylistWithGuide, parsePlaylist, parseXmltv, serializePlaylist, validatePlaylist } from "streamforge";

const playlist = parsePlaylist(m3uText);
const report = validatePlaylist(playlist);
const output = serializePlaylist(playlist);
const enriched = enrichPlaylistWithGuide(playlist, parseXmltv(xmltvText));
```

## Roadmap

- XMLTV/EPG enrichment.
- Playlist diffing and duplicate cleanup.
- Network health checks with concurrency limits.
- Browser demo for drag-and-drop validation.
- Fuzz tests for malformed playlist input.

## License

MIT
