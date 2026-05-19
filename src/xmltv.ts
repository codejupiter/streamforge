import type { XmltvChannel, XmltvGuide, XmltvProgramme } from "./types.js";

const channelPattern = /<channel\b([^>]*)>([\s\S]*?)<\/channel>/gi;
const programmePattern = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/gi;
const attributePattern = /([A-Za-z_:][-A-Za-z0-9_:.]*)\s*=\s*"([^"]*)"/g;

export function parseXmltv(input: string): XmltvGuide {
  return {
    channels: parseChannels(input),
    programmes: parseProgrammes(input)
  };
}

function parseChannels(input: string): XmltvChannel[] {
  const channels: XmltvChannel[] = [];
  let match: RegExpExecArray | null;

  while ((match = channelPattern.exec(input)) !== null) {
    const attributes = parseXmlAttributes(match[1] ?? "");
    const body = match[2] ?? "";
    const id = attributes.get("id");
    if (!id) continue;

    const icon = extractIcon(body);
    channels.push({
      id,
      displayNames: extractTagTexts(body, "display-name"),
      ...(icon ? { icon } : {})
    });
  }

  return channels;
}

function parseProgrammes(input: string): XmltvProgramme[] {
  const programmes: XmltvProgramme[] = [];
  let match: RegExpExecArray | null;

  while ((match = programmePattern.exec(input)) !== null) {
    const attributes = parseXmlAttributes(match[1] ?? "");
    const body = match[2] ?? "";
    const channel = attributes.get("channel");
    const start = parseXmltvDate(attributes.get("start"));
    if (!channel || !start) continue;

    const title = extractTagTexts(body, "title")[0] ?? "";
    if (!title) continue;

    const stop = parseXmltvDate(attributes.get("stop"));
    const subtitle = extractTagTexts(body, "sub-title")[0];
    const description = extractTagTexts(body, "desc")[0];

    programmes.push({
      channel,
      start,
      ...(stop ? { stop } : {}),
      title,
      ...(subtitle ? { subtitle } : {}),
      ...(description ? { description } : {}),
      categories: extractTagTexts(body, "category")
    });
  }

  return programmes.sort((left, right) => left.start.getTime() - right.start.getTime());
}

function parseXmlAttributes(input: string): Map<string, string> {
  const attributes = new Map<string, string>();
  let match: RegExpExecArray | null;

  while ((match = attributePattern.exec(input)) !== null) {
    const key = match[1];
    const value = match[2];
    if (key && value !== undefined) {
      attributes.set(key, decodeXmlEntities(value));
    }
  }

  return attributes;
}

function extractTagTexts(input: string, tagName: string): string[] {
  const pattern = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "gi");
  const values: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    const value = stripXmlTags(match[1] ?? "").trim();
    if (value) values.push(decodeXmlEntities(value));
  }

  return values;
}

function extractIcon(input: string): string | undefined {
  const match = /<icon\b([^>]*)\/?>/i.exec(input);
  if (!match) return undefined;

  const src = parseXmlAttributes(match[1] ?? "").get("src");
  return src || undefined;
}

function stripXmlTags(input: string): string {
  return input.replace(/<[^>]*>/g, "");
}

function decodeXmlEntities(input: string): string {
  return input
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", "\"")
    .replaceAll("&apos;", "'");
}

export function parseXmltvDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;

  const match = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-])(\d{2})(\d{2}))?$/.exec(value.trim());
  if (!match) return undefined;

  const [, year, month, day, hour, minute, second, sign, offsetHour, offsetMinute] = match;
  if (!year || !month || !day || !hour || !minute || !second) return undefined;

  const utc = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
  if (!sign || !offsetHour || !offsetMinute) {
    return new Date(utc);
  }

  const offsetMs = (Number(offsetHour) * 60 + Number(offsetMinute)) * 60 * 1000;
  return new Date(sign === "+" ? utc - offsetMs : utc + offsetMs);
}
