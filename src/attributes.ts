import type { AttributeMap } from "./types.js";

const quotedAttributePattern = /([A-Za-z0-9-_.]+)=("[^"]*"|[^,\s]*)/g;

export function parseAttributes(input: string): AttributeMap {
  const attributes: AttributeMap = {};
  let match: RegExpExecArray | null;

  while ((match = quotedAttributePattern.exec(input)) !== null) {
    const key = match[1];
    if (!key) continue;

    const rawValue = match[2] ?? "";
    attributes[key] = coerceAttributeValue(unquote(rawValue));
  }

  return attributes;
}

export function serializeAttributes(attributes: AttributeMap, delimiter = " "): string {
  return Object.entries(attributes)
    .map(([key, value]) => `${key}=${formatAttributeValue(value)}`)
    .join(delimiter);
}

function unquote(value: string): string {
  if (value.startsWith("\"") && value.endsWith("\"")) {
    return value.slice(1, -1);
  }

  return value;
}

function coerceAttributeValue(value: string): string | number | boolean {
  if (value === "YES") return true;
  if (value === "NO") return false;

  const numericValue = Number(value);
  if (value !== "" && Number.isFinite(numericValue)) {
    return numericValue;
  }

  return value;
}

function formatAttributeValue(value: string | number | boolean): string {
  if (value === true) return "YES";
  if (value === false) return "NO";
  if (typeof value === "number") return String(value);

  if (/^[A-Za-z0-9._/-]+$/.test(value)) {
    return value;
  }

  return `"${value.replaceAll("\"", "\\\"")}"`;
}
