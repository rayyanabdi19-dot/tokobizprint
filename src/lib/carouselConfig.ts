import { BIZPRINT_IMAGES } from './constants';
import {
  CREATOR_CONFIG,
  buildYouTubeThumbnailUrl,
  getTikTokProfileUrl,
  getYouTubeChannelUrl,
  type LatestYouTubeVideo,
} from './creatorConfig';

export type CarouselPlatform = 'youtube' | 'tiktok' | 'promo';

export interface PromoSlide {
  id: string;
  platform: CarouselPlatform;
  badgeText: string;
  title: string;
  ctaLabel: string;
  url: string;
  /** Isi ID video YouTube (contoh: "abc123XYZ") agar thumbnail otomatis terambil dari YouTube. */
  youtubeVideoId?: string;
  /** Gambar custom untuk TikTok, promo, atau data cadangan YouTube. */
  thumbnailUrl: string;
  /** Opsional: avatar kreator yang ditampilkan di slide TikTok. */
  avatarUrl?: string;
  /** Opsional: daftar cover TikTok yang berotasi otomatis. */
  rotatingThumbnails?: string[];
}

export function getSlideThumbnailUrl(slide: PromoSlide, coverRotationIndex = 0): string {
  const cleanId = slide.youtubeVideoId?.trim();
  if (slide.platform === 'youtube' && cleanId && /^[A-Za-z0-9_-]{6,20}$/.test(cleanId)) {
    return buildYouTubeThumbnailUrl(cleanId);
  }
  if (slide.rotatingThumbnails && slide.rotatingThumbnails.length > 0) {
    return slide.rotatingThumbnails[coverRotationIndex % slide.rotatingThumbnails.length];
  }
  return slide.thumbnailUrl;
}

export function buildFallbackSlides(): PromoSlide[] {
  const ytUrl = getYouTubeChannelUrl(CREATOR_CONFIG.youtubeChannelId);
  const ttUrl = getTikTokProfileUrl(CREATOR_CONFIG.tiktokHandle);
  const ttCovers =
    CREATOR_CONFIG.tiktokCustomThumbnails.length > 0
      ? CREATOR_CONFIG.tiktokCustomThumbnails
      : [BIZPRINT_IMAGES.sewaBaju];

  return [
    {
      id: 'yt-fallback-1',
      platform: 'youtube',
      badgeText: 'YOUTUBE',
      title: 'Lihat review produk & info sewa baju terbaru di YouTube kami',
      ctaLabel: 'Tonton & Subscribe',
      url: ytUrl,
      thumbnailUrl: BIZPRINT_IMAGES.freelanceKonten,
    },
    {
      id: 'tt-creator-live',
      platform: 'tiktok',
      badgeText: 'KONTEN TIKTOK TERBARU',
      title: `Intip koleksi harian & promo cepat di TikTok ${CREATOR_CONFIG.tiktokHandle}`,
      ctaLabel: 'Tonton & Follow',
      url: ttUrl,
      avatarUrl: CREATOR_CONFIG.creatorAvatarUrl,
      thumbnailUrl: ttCovers[0],
      rotatingThumbnails: ttCovers,
    },
    {
      id: 'yt-fallback-2',
      platform: 'youtube',
      badgeText: 'VIDEO BARU',
      title: 'Tips pilih paket cetak, desain, dan ukuran kostum yang pas',
      ctaLabel: 'Tonton & Subscribe',
      url: ytUrl,
      thumbnailUrl: BIZPRINT_IMAGES.heroStudio,
    },
  ];
}

export function buildCarouselSlidesFromFeed(ytVideos: LatestYouTubeVideo[]): PromoSlide[] {
  const fallback = buildFallbackSlides();
  if (!ytVideos || ytVideos.length === 0) return fallback;

  const ttSlide = fallback.find((s) => s.platform === 'tiktok')!;
  const liveYtSlides: PromoSlide[] = ytVideos.slice(0, 2).map((video, idx) => ({
    id: `yt-live-${video.videoId}`,
    platform: 'youtube',
    badgeText: idx === 0 ? 'VIDEO BARU' : 'YOUTUBE',
    title: video.title,
    ctaLabel: 'Tonton & Subscribe',
    url: video.url,
    youtubeVideoId: video.videoId,
    thumbnailUrl: video.thumbnailUrl,
  }));

  // Urutan rapi: Video YouTube #1 → TikTok → Video YouTube #2 (jika ada)
  if (liveYtSlides.length >= 2) {
    return [liveYtSlides[0], ttSlide, liveYtSlides[1]];
  }
  return [liveYtSlides[0], ttSlide];
}

export const PROMO_CAROUSEL_SLIDES: PromoSlide[] = buildFallbackSlides();
