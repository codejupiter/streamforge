import "../demo/styles.css";
import { enrichPlaylistWithGuide, parsePlaylist, parseXmltv, serializePlaylist, validatePlaylist } from "../src/index.js";
import type { EnrichedPlaylist, Playlist, ValidationIssue, XmltvGuide } from "../src/index.js";
import sampleGuide from "../samples/guide.xml?raw";
import samplePlaylist from "../samples/iptv.m3u?raw";

interface DemoState {
  playlistText: string;
  guideText: string;
  playlistName: string;
  guideName: string;
}

const state: DemoState = {
  playlistText: "",
  guideText: "",
  playlistName: "samples/iptv.m3u",
  guideName: "samples/guide.xml"
};

const elements = {
  channelRows: getElement<HTMLTableSectionElement>("channel-rows"),
  entryCount: getElement<HTMLElement>("entry-count"),
  exportPlaylist: getElement<HTMLButtonElement>("export-playlist"),
  guideFile: getElement<HTMLInputElement>("guide-file"),
  guideName: getElement<HTMLElement>("guide-name"),
  issueCount: getElement<HTMLElement>("issue-count"),
  issuesList: getElement<HTMLElement>("issues-list"),
  kindBadge: getElement<HTMLElement>("kind-badge"),
  loadSamples: getElement<HTMLButtonElement>("load-samples"),
  matchCount: getElement<HTMLElement>("match-count"),
  outputPreview: getElement<HTMLElement>("output-preview"),
  outputSize: getElement<HTMLElement>("output-size"),
  playlistFile: getElement<HTMLInputElement>("playlist-file"),
  playlistName: getElement<HTMLElement>("playlist-name"),
  validityBadge: getElement<HTMLElement>("validity-badge"),
  variantCount: getElement<HTMLElement>("variant-count")
};

void loadSamples();

elements.loadSamples.addEventListener("click", () => {
  void loadSamples();
});

elements.exportPlaylist.addEventListener("click", () => {
  const playlist = parsePlaylist(state.playlistText);
  downloadText("streamforge-formatted.m3u", serializePlaylist(playlist));
});

elements.playlistFile.addEventListener("change", () => {
  void loadFile(elements.playlistFile, "playlist");
});

elements.guideFile.addEventListener("change", () => {
  void loadFile(elements.guideFile, "guide");
});

async function loadSamples(): Promise<void> {
  state.playlistText = samplePlaylist;
  state.guideText = sampleGuide;
  state.playlistName = "samples/iptv.m3u";
  state.guideName = "samples/guide.xml";
  render();
}

async function loadFile(input: HTMLInputElement, target: "playlist" | "guide"): Promise<void> {
  const file = input.files?.[0];
  if (!file) return;

  const text = await file.text();
  if (target === "playlist") {
    state.playlistText = text;
    state.playlistName = file.name;
  } else {
    state.guideText = text;
    state.guideName = file.name;
  }

  render();
}

function render(): void {
  const playlist = parsePlaylist(state.playlistText);
  const guide = safeParseGuide(state.guideText);
  const report = validatePlaylist(playlist, { warnOnRelativeUrls: true });
  const enriched = guide ? enrichPlaylistWithGuide(playlist, guide) : undefined;
  const formatted = serializePlaylist(playlist);

  elements.playlistName.textContent = state.playlistName;
  elements.guideName.textContent = state.guideName;
  elements.entryCount.textContent = String(playlist.medias.length);
  elements.variantCount.textContent = String(playlist.variants.length);
  elements.issueCount.textContent = String(report.issues.length);
  elements.matchCount.textContent = String(countMatches(enriched));
  elements.kindBadge.textContent = playlist.kind;
  elements.validityBadge.textContent = report.valid ? "Valid" : "Needs Work";
  elements.validityBadge.dataset.tone = report.valid ? "ok" : "error";
  elements.outputPreview.textContent = formatted;
  elements.outputSize.textContent = `${new Blob([formatted]).size} bytes`;

  renderIssues(report.issues);
  renderChannels(playlist, enriched);
}

function safeParseGuide(input: string): XmltvGuide | undefined {
  if (!input.trim()) return undefined;

  try {
    return parseXmltv(input);
  } catch {
    return undefined;
  }
}

function renderIssues(issues: ValidationIssue[]): void {
  elements.issuesList.replaceChildren();

  if (issues.length === 0) {
    elements.issuesList.append(createIssueNode({ severity: "warning", code: "CLEAR", message: "No validation issues found." }));
    return;
  }

  for (const issue of issues) {
    elements.issuesList.append(createIssueNode(issue));
  }
}

function renderChannels(playlist: Playlist, enriched: EnrichedPlaylist | undefined): void {
  elements.channelRows.replaceChildren();
  const medias = enriched?.medias ?? playlist.medias.map((media) => ({ ...media, programmes: [] }));

  if (medias.length === 0) {
    const row = document.createElement("tr");
    row.innerHTML = `<td colspan="4">No media entries found.</td>`;
    elements.channelRows.append(row);
    return;
  }

  for (const media of medias) {
    const row = document.createElement("tr");
    const guideName = media.guideChannel?.displayNames[0] ?? media.guideChannel?.id ?? "Unmatched";
    const nextProgramme = media.programmes[0]?.title ?? "None in window";

    row.innerHTML = `
      <td><strong>${escapeHtml(media.name || "Untitled")}</strong><span>${escapeHtml(media.url)}</span></td>
      <td>${escapeHtml(media.group ?? String(media.attributes["group-title"] ?? ""))}</td>
      <td>${escapeHtml(guideName)}</td>
      <td>${escapeHtml(nextProgramme)}</td>
    `;
    elements.channelRows.append(row);
  }
}

function createIssueNode(issue: ValidationIssue): HTMLElement {
  const node = document.createElement("article");
  node.className = "issue";
  node.dataset.severity = issue.severity;
  node.innerHTML = `
    <strong>${escapeHtml(issue.code)}</strong>
    <span>${escapeHtml(issue.line ? `Line ${issue.line}: ${issue.message}` : issue.message)}</span>
  `;
  return node;
}

function countMatches(enriched: EnrichedPlaylist | undefined): number {
  return enriched?.medias.filter((media) => media.guideChannel).length ?? 0;
}

function downloadText(filename: string, text: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "audio/x-mpegurl" }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#039;"
    };
    return entities[character] ?? character;
  });
}

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
}
