#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { enrichPlaylistWithGuide } from "./enrich.js";
import { parsePlaylist } from "./parser.js";
import { serializePlaylist } from "./serializer.js";
import { validatePlaylist } from "./validator.js";
import { parseXmltv } from "./xmltv.js";

const [, , command, filePath, guidePath] = process.argv;

if (!command || !filePath || !["parse", "validate", "format", "epg"].includes(command)) {
  console.error("Usage: streamforge <parse|validate|format|epg> <playlist-file> [guide.xml]");
  process.exit(1);
}

const input = readFileSync(filePath, "utf8");
const playlist = parsePlaylist(input);

if (command === "parse") {
  console.log(JSON.stringify(playlist, null, 2));
}

if (command === "format") {
  process.stdout.write(serializePlaylist(playlist));
}

if (command === "validate") {
  const report = validatePlaylist(playlist, { warnOnRelativeUrls: true });
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.valid ? 0 : 2);
}

if (command === "epg") {
  if (!guidePath) {
    console.error("Usage: streamforge epg <playlist-file> <guide.xml>");
    process.exit(1);
  }

  const guide = parseXmltv(readFileSync(guidePath, "utf8"));
  const enriched = enrichPlaylistWithGuide(playlist, guide);
  console.log(JSON.stringify(enriched, null, 2));
}
