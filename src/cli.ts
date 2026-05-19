#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parsePlaylist } from "./parser.js";
import { serializePlaylist } from "./serializer.js";
import { validatePlaylist } from "./validator.js";

const [, , command, filePath] = process.argv;

if (!command || !filePath || !["parse", "validate", "format"].includes(command)) {
  console.error("Usage: streamforge <parse|validate|format> <playlist-file>");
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
