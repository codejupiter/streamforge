import { describe, expect, it } from "vitest";
import { parsePlaylist } from "./parser.js";
import { serializePlaylist } from "./serializer.js";
import { validatePlaylist } from "./validator.js";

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
