import { parseAttributes } from "./attributes.js";
import type { MediaEntry, Playlist, PlaylistTag, Rendition, SourceLocation, StreamVariant } from "./types.js";

interface PendingExtInf {
  duration: number;
  name: string;
  attributes: Record<string, string | number | boolean>;
  source: SourceLocation;
}

interface PendingStreamInf {
  attributes: Record<string, string | number | boolean>;
  source: SourceLocation;
}

export function parsePlaylist(input: string): Playlist {
  const playlist: Playlist = {
    kind: "iptv",
    hasHeader: false,
    header: {},
    medias: [],
    variants: [],
    renditions: [],
    tags: [],
    comments: [],
    danglingTags: []
  };

  let pendingExtInf: PendingExtInf | undefined;
  let pendingStreamInf: PendingStreamInf | undefined;
  let pendingGroup: string | undefined;

  const lines = input.replaceAll("\r\n", "\n").split("\n");

  lines.forEach((raw, index) => {
    const lineNumber = index + 1;
    const line = raw.trim();
    if (line === "") return;

    if (line.startsWith("#EXTM3U")) {
      playlist.hasHeader = true;
      playlist.header = parseTagAttributes(line);
      return;
    }

    if (line.startsWith("#EXTINF:")) {
      pendingExtInf = parseExtInf(line, { line: lineNumber, raw });
      return;
    }

    if (line.startsWith("#EXTGRP:")) {
      pendingGroup = line.slice("#EXTGRP:".length).trim();
      return;
    }

    if (line.startsWith("#EXT-X-STREAM-INF:")) {
      pendingStreamInf = {
        attributes: parseAttributes(line.slice("#EXT-X-STREAM-INF:".length)),
        source: { line: lineNumber, raw }
      };
      return;
    }

    if (line.startsWith("#EXT-X-MEDIA:")) {
      const rendition: Rendition = {
        attributes: parseAttributes(line.slice("#EXT-X-MEDIA:".length)),
        source: { line: lineNumber, raw }
      };
      playlist.renditions.push(rendition);
      return;
    }

    if (line.startsWith("#EXT-X-")) {
      playlist.tags.push(parseHlsTag(line, { line: lineNumber, raw }));
      return;
    }

    if (line.startsWith("#")) {
      playlist.comments.push(line);
      return;
    }

    if (pendingStreamInf) {
      const variant: StreamVariant = {
        attributes: pendingStreamInf.attributes,
        uri: line,
        source: pendingStreamInf.source
      };
      playlist.variants.push(variant);
      pendingStreamInf = undefined;
      return;
    }

    if (pendingExtInf) {
      const media: MediaEntry = {
        duration: pendingExtInf.duration,
        name: pendingExtInf.name,
        attributes: pendingExtInf.attributes,
        url: line,
        ...(pendingGroup ? { group: pendingGroup } : {}),
        source: pendingExtInf.source
      };
      playlist.medias.push(media);
      pendingExtInf = undefined;
      pendingGroup = undefined;
      return;
    }

    playlist.tags.push({
      name: "URI",
      value: line,
      source: { line: lineNumber, raw }
    });
  });

  if (pendingExtInf) {
    playlist.danglingTags.push({
      name: "EXTINF",
      value: pendingExtInf.name,
      source: pendingExtInf.source
    });
  }

  if (pendingStreamInf) {
    playlist.danglingTags.push({
      name: "EXT-X-STREAM-INF",
      attributes: pendingStreamInf.attributes,
      source: pendingStreamInf.source
    });
  }

  playlist.kind = inferPlaylistKind(playlist);
  return playlist;
}

function parseExtInf(line: string, source: SourceLocation): PendingExtInf {
  const body = line.slice("#EXTINF:".length);
  const commaIndex = body.indexOf(",");
  const metadata = commaIndex === -1 ? body : body.slice(0, commaIndex);
  const name = commaIndex === -1 ? "" : body.slice(commaIndex + 1).trim();
  const [durationValue = ""] = metadata.trim().split(/\s+/, 1);
  const attributesStart = metadata.indexOf(" ");
  const attributeText = attributesStart === -1 ? "" : metadata.slice(attributesStart + 1);

  return {
    duration: Number(durationValue),
    name,
    attributes: parseAttributes(attributeText),
    source
  };
}

function parseTagAttributes(line: string): Record<string, string | number | boolean> {
  const firstSpace = line.indexOf(" ");
  if (firstSpace === -1) return {};
  return parseAttributes(line.slice(firstSpace + 1));
}

function parseHlsTag(line: string, source: SourceLocation): PlaylistTag {
  const colonIndex = line.indexOf(":");
  const name = colonIndex === -1 ? line.slice(1) : line.slice(1, colonIndex);
  const value = colonIndex === -1 ? undefined : line.slice(colonIndex + 1);

  return {
    name,
    ...(value === undefined ? {} : { value }),
    ...(value?.includes("=") ? { attributes: parseAttributes(value) } : {}),
    source
  };
}

function inferPlaylistKind(playlist: Playlist): Playlist["kind"] {
  const hasHls = playlist.variants.length > 0 || playlist.renditions.length > 0 || playlist.tags.some((tag) => tag.name.startsWith("EXT-X-"));
  const hasIptv = playlist.medias.length > 0;

  if (playlist.variants.length > 0) return hasIptv ? "mixed" : "hls-master";
  if (hasHls) return hasIptv ? "mixed" : "hls-media";
  return "iptv";
}
