import { serializeAttributes } from "./attributes.js";
import type { Playlist } from "./types.js";

export function serializePlaylist(playlist: Playlist): string {
  const lines: string[] = [];
  const headerAttributes = serializeAttributes(playlist.header);
  lines.push(headerAttributes ? `#EXTM3U ${headerAttributes}` : "#EXTM3U");

  for (const rendition of playlist.renditions) {
    lines.push(`#EXT-X-MEDIA:${serializeAttributes(rendition.attributes, ",")}`);
  }

  for (const tag of playlist.tags) {
    if (tag.name === "URI") {
      lines.push(tag.value ?? "");
      continue;
    }

    lines.push(tag.value === undefined ? `#${tag.name}` : `#${tag.name}:${tag.value}`);
  }

  for (const variant of playlist.variants) {
    lines.push(`#EXT-X-STREAM-INF:${serializeAttributes(variant.attributes, ",")}`);
    lines.push(variant.uri);
  }

  for (const media of playlist.medias) {
    const attributes = serializeAttributes(media.attributes);
    const metadata = attributes ? `${media.duration} ${attributes}` : String(media.duration);
    lines.push(`#EXTINF:${metadata},${media.name}`);
    if (media.group) lines.push(`#EXTGRP:${media.group}`);
    lines.push(media.url);
  }

  return `${lines.join("\n")}\n`;
}
