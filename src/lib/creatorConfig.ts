import { BIZPRINT_IMAGES } from './constants';

export interface CreatorConfig {
  /** Channel ID YouTube resmi (diawali "UC...") */
  youtubeChannelId: string;
  /** Handle tampilan YouTube (opsional, contoh: "@namachannel") */
  youtubeHandle: string;
  /** Handle TikTok tanpa spasi (contoh: "@delvpenakut") */
  tiktokHandle: string;
  /** Foto profil kreator untuk ditampilkan di slide TikTok */
  creatorAvatarUrl: string;
  /** 2-3 gambar cover pilihan yang berotasi otomatis di slide TikTok */
  tiktokCustomThumbnails: string[];
}

export const CREATOR_CONFIG: CreatorConfig = {
  youtubeChannelId: 'UCU8Ef3sc6mtEWwJh91Y1vBg',
  youtubeHandle: '@delvpenakut',
  tiktokHandle: '@delvpenakut',
  creatorAvatarUrl: BIZPRINT_IMAGES.heroStudio,
  tiktokCustomThumbnails: [
    BIZPRINT_IMAGES.sewaBaju,
    BIZPRINT_IMAGES.freelanceKonten,
    BIZPRINT_IMAGES.heroStudio,
  ],
};

export interface LatestYouTubeVideo {
  videoId: string;
  title: string;
  url: string;
  thumbnailUrl: string;
  publishedAt?: string;
}

const YT_CACHE_TTL_MS = 60 * 60 * 1000; // 1 jam

function getYtCacheKey(channelId: string): string {
  return `bizprint_yt_feed_${channelId}`;
}

function isValidVideoId(id: string): boolean {
  return /^[A-Za-z0-9_-]{6,20}$/.test(id);
}

export function extractYouTubeVideoId(guid?: string, link?: string): string | null {
  if (typeof guid === 'string') {
    const matchGuid = guid.match(/yt:video:([A-Za-z0-9_-]{6,20})/);
    if (matchGuid?.[1] && isValidVideoId(matchGuid[1])) return matchGuid[1];
  }
  if (typeof link === 'string') {
    const matchWatch = link.match(/[?&]v=([A-Za-z0-9_-]{6,20})/);
    if (matchWatch?.[1] && isValidVideoId(matchWatch[1])) return matchWatch[1];
    const matchShorts = link.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]{6,20})/);
    if (matchShorts?.[1] && isValidVideoId(matchShorts[1])) return matchShorts[1];
    const matchShortUrl = link.match(/youtu\.be\/([A-Za-z0-9_-]{6,20})/);
    if (matchShortUrl?.[1] && isValidVideoId(matchShortUrl[1])) return matchShortUrl[1];
  }
  return null;
}

export function buildYouTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function getYouTubeChannelUrl(channelId = CREATOR_CONFIG.youtubeChannelId): string {
  return `https://www.youtube.com/channel/${channelId}`;
}

export function getTikTokProfileUrl(handle = CREATOR_CONFIG.tiktokHandle): string {
  const clean = handle.trim().startsWith('@') ? handle.trim() : `@${handle.trim()}`;
  return `https://www.tiktok.com/${clean}`;
}

function readCachedYouTubeVideos(channelId: string): LatestYouTubeVideo[] | null {
  try {
    const raw = sessionStorage.getItem(getYtCacheKey(channelId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; videos?: LatestYouTubeVideo[] };
    if (
      !parsed ||
      typeof parsed.savedAt !== 'number' ||
      !Array.isArray(parsed.videos) ||
      Date.now() - parsed.savedAt > YT_CACHE_TTL_MS
    ) {
      return null;
    }
    return parsed.videos;
  } catch {
    return null;
  }
}

function saveCachedYouTubeVideos(channelId: string, videos: LatestYouTubeVideo[]): void {
  try {
    sessionStorage.setItem(
      getYtCacheKey(channelId),
      JSON.stringify({ savedAt: Date.now(), videos })
    );
  } catch {
    // ignore storage quota errors
  }
}

interface Rss2JsonItem {
  title?: string;
  link?: string;
  guid?: string;
  pubDate?: string;
}

interface Rss2JsonResponse {
  status?: string;
  items?: Rss2JsonItem[];
}

/**
 * Menarik 2 video terbaru dari feed RSS resmi YouTube melalui proxy rss2json.
 * Hasilnya disimpan di sessionStorage selama 1 jam agar loading tetap instan.
 * Jika offline atau gagal, mengembalikan array kosong supaya banner memakai data cadangan.
 */
export async function fetchLatestYouTubeVideos(
  channelId = CREATOR_CONFIG.youtubeChannelId,
  limit = 2
): Promise<LatestYouTubeVideo[]> {
  if (!/^UC[A-Za-z0-9_-]{10,40}$/.test(channelId)) {
    return [];
  }

  const cached = readCachedYouTubeVideos(channelId);
  if (cached && cached.length > 0) {
    return cached.slice(0, limit);
  }

  const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
    channelId
  )}`;
  const endpoint = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(endpoint, { signal: controller.signal });
    if (!res.ok) return [];
    const data = (await res.json()) as Rss2JsonResponse;
    if (data.status !== 'ok' || !Array.isArray(data.items)) return [];

    const videos: LatestYouTubeVideo[] = [];
    for (const item of data.items) {
      const videoId = extractYouTubeVideoId(item.guid, item.link);
      const rawTitle = typeof item.title === 'string' ? item.title.trim() : '';
      if (!videoId || !rawTitle) continue;
      videos.push({
        videoId,
        title: rawTitle,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        thumbnailUrl: buildYouTubeThumbnailUrl(videoId),
        publishedAt: typeof item.pubDate === 'string' ? item.pubDate : undefined,
      });
      if (videos.length >= limit) break;
    }

    if (videos.length > 0) {
      saveCachedYouTubeVideos(channelId, videos);
    }
    return videos;
  } catch {
    // Silent fallback when offline, slow, or blocked by browser CORS/sandbox
    return [];
  } finally {
    window.clearTimeout(timeout);
  }
}
