import { describe, expect, it } from "vitest";
import { enrichPlaylistWithGuide } from "./enrich.js";
import { parsePlaylist } from "./parser.js";
import { serializePlaylist } from "./serializer.js";
import { validatePlaylist } from "./validator.js";
import { parseXmltv, parseXmltvDate } from "./xmltv.js";

describe("parsePlaylist", () => {
  it("parses IPTV EXTINF entries", () => {
    const playlist = parsePlaylist(`#EXTM3U
#EXTINF:-1 tvg-id="one" group-title="News",Channel One
#EXTGRP:News
https://example.com/one.m3u8
`);

    expect(playlist.kind).toBe("iptv");
    expect(playlist.medias).toHaveLength(1);
    expect(playlist.medias[0]?.attributes["tvg-id"]).toBe("one");
    expect(playlist.medias[0]?.group).toBe("News");
  });

  it("parses HLS master variants", () => {
    const playlist = parsePlaylist(`#EXTM3U
#EXT-X-VERSION:3
#EXT-X-STREAM-INF:BANDWIDTH=1280000,RESOLUTION=640x360
low/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2560000,RESOLUTION=1280x720
mid/index.m3u8
`);

    expect(playlist.kind).toBe("hls-master");
    expect(playlist.variants).toHaveLength(2);
    expect(playlist.variants[0]?.attributes.BANDWIDTH).toBe(1280000);
    expect(playlist.variants[1]?.uri).toBe("mid/index.m3u8");
  });
});

describe("serializePlaylist", () => {
  it("round trips parsed playlists into M3U text", () => {
    const playlist = parsePlaylist(`#EXTM3U
#EXTINF:100,Example
https://example.com/live.m3u8
`);

    expect(serializePlaylist(playlist)).toContain("#EXTINF:100,Example");
  });
});

describe("validatePlaylist", () => {
  it("reports missing headers", () => {
    const playlist = parsePlaylist(`#EXTINF:-1,A
https://example.com/live.m3u8
`);

    expect(validatePlaylist(playlist).issues.some((issue) => issue.code === "MISSING_HEADER")).toBe(true);
  });

  it("reports dangling tags", () => {
    const playlist = parsePlaylist(`#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=1280000
`);

    expect(validatePlaylist(playlist).issues.some((issue) => issue.code === "DANGLING_TAG")).toBe(true);
  });

  it("reports duplicate URLs", () => {
    const playlist = parsePlaylist(`#EXTM3U
#EXTINF:-1,A
https://example.com/live.m3u8
#EXTINF:-1,B
https://example.com/live.m3u8
`);

    expect(validatePlaylist(playlist).issues.some((issue) => issue.code === "DUPLICATE_URL")).toBe(true);
  });
});

describe("parseXmltv", () => {
  it("parses channels and programmes", () => {
    const guide = parseXmltv(`<?xml version="1.0" encoding="UTF-8"?>
<tv>
  <channel id="news-one">
    <display-name>News One</display-name>
    <icon src="https://example.com/news.png" />
  </channel>
  <programme channel="news-one" start="20260519090000 +0000" stop="20260519100000 +0000">
    <title>Morning Briefing</title>
    <category>News</category>
  </programme>
</tv>`);

    expect(guide.channels[0]?.id).toBe("news-one");
    expect(guide.channels[0]?.icon).toBe("https://example.com/news.png");
    expect(guide.programmes[0]?.title).toBe("Morning Briefing");
  });

  it("parses XMLTV dates with offsets", () => {
    expect(parseXmltvDate("20260519090000 +0200")?.toISOString()).toBe("2026-05-19T07:00:00.000Z");
  });
});

describe("enrichPlaylistWithGuide", () => {
  it("matches playlist media to XMLTV channels", () => {
    const playlist = parsePlaylist(`#EXTM3U
#EXTINF:-1 tvg-id="news-one" tvg-name="News One",News One
https://example.com/news.m3u8
`);
    const guide = parseXmltv(`<tv>
  <channel id="news-one"><display-name>News One</display-name></channel>
  <programme channel="news-one" start="20260519090000 +0000" stop="20260519100000 +0000"><title>Morning Briefing</title></programme>
</tv>`);

    const enriched = enrichPlaylistWithGuide(playlist, guide, {
      now: new Date("2026-05-19T08:30:00.000Z"),
      horizonHours: 3
    });

    expect(enriched.medias[0]?.guideChannel?.id).toBe("news-one");
    expect(enriched.medias[0]?.programmes[0]?.title).toBe("Morning Briefing");
    expect(enriched.unmatchedMedia).toHaveLength(0);
  });
});
