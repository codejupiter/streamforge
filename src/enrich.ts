import type { EnrichedMediaEntry, EnrichedPlaylist, MediaEntry, Playlist, XmltvChannel, XmltvGuide, XmltvProgramme } from "./types.js";

export interface EnrichOptions {
  now?: Date;
  horizonHours?: number;
}

export function enrichPlaylistWithGuide(playlist: Playlist, guide: XmltvGuide, options: EnrichOptions = {}): EnrichedPlaylist {
  const now = options.now ?? new Date();
  const horizonMs = (options.horizonHours ?? 24) * 60 * 60 * 1000;
  const windowEnd = new Date(now.getTime() + horizonMs);
  const channelsById = new Map(guide.channels.map((channel) => [normalize(channel.id), channel]));
  const channelsByName = buildNameIndex(guide.channels);
  const matchedChannelIds = new Set<string>();

  const medias = playlist.medias.map((media): EnrichedMediaEntry => {
    const guideChannel = findGuideChannel(media, channelsById, channelsByName);
    const programmes = guideChannel ? findProgrammes(guideChannel, guide.programmes, now, windowEnd) : [];

    if (guideChannel) matchedChannelIds.add(guideChannel.id);

    return {
      ...media,
      ...(guideChannel ? { guideChannel } : {}),
      programmes
    };
  });

  return {
    playlist,
    medias,
    unmatchedMedia: medias.filter((media) => !media.guideChannel),
    unmatchedGuideChannels: guide.channels.filter((channel) => !matchedChannelIds.has(channel.id))
  };
}

function buildNameIndex(channels: XmltvChannel[]): Map<string, XmltvChannel> {
  const index = new Map<string, XmltvChannel>();

  for (const channel of channels) {
    for (const name of channel.displayNames) {
      index.set(normalize(name), channel);
    }
  }

  return index;
}

function findGuideChannel(
  media: MediaEntry,
  channelsById: Map<string, XmltvChannel>,
  channelsByName: Map<string, XmltvChannel>
): XmltvChannel | undefined {
  const tvgId = String(media.attributes["tvg-id"] ?? "");
  const tvgName = String(media.attributes["tvg-name"] ?? "");

  return (
    channelsById.get(normalize(tvgId)) ??
    channelsByName.get(normalize(tvgName)) ??
    channelsByName.get(normalize(media.name))
  );
}

function findProgrammes(channel: XmltvChannel, programmes: XmltvProgramme[], now: Date, windowEnd: Date): XmltvProgramme[] {
  return programmes.filter((programme) => {
    if (programme.channel !== channel.id) return false;

    const programmeEnd = programme.stop ?? programme.start;
    return programmeEnd >= now && programme.start <= windowEnd;
  });
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}
