export type PlaylistKind = "iptv" | "hls-media" | "hls-master" | "mixed";

export type AttributeMap = Record<string, string | number | boolean>;

export interface SourceLocation {
  line: number;
  raw: string;
}

export interface Playlist {
  kind: PlaylistKind;
  hasHeader: boolean;
  header: AttributeMap;
  medias: MediaEntry[];
  variants: StreamVariant[];
  renditions: Rendition[];
  tags: PlaylistTag[];
  comments: string[];
  danglingTags: PlaylistTag[];
}

export interface MediaEntry {
  duration: number;
  name: string;
  attributes: AttributeMap;
  url: string;
  group?: string;
  source: SourceLocation;
}

export interface StreamVariant {
  attributes: AttributeMap;
  uri: string;
  source: SourceLocation;
}

export interface Rendition {
  attributes: AttributeMap;
  source: SourceLocation;
}

export interface PlaylistTag {
  name: string;
  value?: string;
  attributes?: AttributeMap;
  source: SourceLocation;
}

export type ValidationSeverity = "error" | "warning";

export interface ValidationIssue {
  severity: ValidationSeverity;
  code: string;
  message: string;
  line?: number;
}

export interface ValidationReport {
  valid: boolean;
  issues: ValidationIssue[];
}
