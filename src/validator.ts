import type { Playlist, ValidationIssue, ValidationReport } from "./types.js";

export interface ValidationOptions {
  requireHeader?: boolean;
  warnOnRelativeUrls?: boolean;
}

export function validatePlaylist(playlist: Playlist, options: ValidationOptions = {}): ValidationReport {
  const issues: ValidationIssue[] = [];
  const requireHeader = options.requireHeader ?? true;
  const warnOnRelativeUrls = options.warnOnRelativeUrls ?? false;

  if (requireHeader && !playlist.hasHeader) {
    issues.push({
      severity: "error",
      code: "MISSING_HEADER",
      message: "Playlist is missing the #EXTM3U header."
    });
  }

  if (playlist.medias.length === 0 && playlist.variants.length === 0) {
    issues.push({
      severity: "warning",
      code: "EMPTY_PLAYLIST",
      message: "Playlist has no media entries or HLS variants."
    });
  }

  for (const tag of playlist.danglingTags) {
    issues.push({
      severity: "error",
      code: "DANGLING_TAG",
      message: `${tag.name} at line ${tag.source.line} is not followed by a URI.`,
      line: tag.source.line
    });
  }

  for (const media of playlist.medias) {
    if (!Number.isFinite(media.duration)) {
      issues.push({
        severity: "error",
        code: "INVALID_DURATION",
        message: `Media entry "${media.name}" has an invalid EXTINF duration.`,
        line: media.source.line
      });
    }

    addUrlIssue(media.url, media.source.line, issues, warnOnRelativeUrls);
  }

  for (const variant of playlist.variants) {
    addUrlIssue(variant.uri, variant.source.line, issues, warnOnRelativeUrls);

    if (!("BANDWIDTH" in variant.attributes)) {
      issues.push({
        severity: "warning",
        code: "MISSING_BANDWIDTH",
        message: "HLS variant is missing BANDWIDTH.",
        line: variant.source.line
      });
    }
  }

  for (const issue of duplicateUrlIssues(playlist)) {
    issues.push(issue);
  }

  return {
    valid: issues.every((issue) => issue.severity !== "error"),
    issues
  };
}

function addUrlIssue(url: string, line: number, issues: ValidationIssue[], warnOnRelativeUrls: boolean): void {
  if (url.trim() === "") {
    issues.push({
      severity: "error",
      code: "EMPTY_URL",
      message: "Playlist entry has an empty URL.",
      line
    });
    return;
  }

  if (warnOnRelativeUrls && !isAbsoluteOrRootRelative(url)) {
    issues.push({
      severity: "warning",
      code: "RELATIVE_URL",
      message: `URL "${url}" is relative.`,
      line
    });
  }
}

function duplicateUrlIssues(playlist: Playlist): ValidationIssue[] {
  const seen = new Map<string, number>();
  const issues: ValidationIssue[] = [];
  const urls = [
    ...playlist.medias.map((media) => ({ url: media.url, line: media.source.line })),
    ...playlist.variants.map((variant) => ({ url: variant.uri, line: variant.source.line }))
  ];

  for (const entry of urls) {
    const firstLine = seen.get(entry.url);
    if (firstLine !== undefined) {
      issues.push({
        severity: "warning",
        code: "DUPLICATE_URL",
        message: `URL "${entry.url}" duplicates an entry from line ${firstLine}.`,
        line: entry.line
      });
      continue;
    }

    seen.set(entry.url, entry.line);
  }

  return issues;
}

function isAbsoluteOrRootRelative(url: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("/");
}
