import { ApifyClient } from "apify-client"
import { ScrapedVideo, ScrapeConfig, DurationRange } from "./types"

const client = new ApifyClient({ token: process.env.APIFY_API_TOKEN })

const DURATION_RANGES: Record<DurationRange, [number, number]> = {
  short:  [0, 15],
  medium: [15, 45],
  long:   [45, 999],
  any:    [0, 999],
}

function passesFilters(video: ScrapedVideo, config: ScrapeConfig): boolean {
  const [minDur, maxDur] = DURATION_RANGES[config.durationRange]

  if (video.playCount < config.minViews) return false
  if (video.shareCount < config.minShares) return false
  if (video.durationSeconds < minDur || video.durationSeconds > maxDur) return false

  if (config.daysOld > 0) {
    const cutoff = Date.now() / 1000 - config.daysOld * 86400
    if (video.createdAt > 0 && video.createdAt < cutoff) return false
  }

  if (config.creatorSize !== "any") {
    const f = video.authorFollowers
    if (config.creatorSize === "nano"  && f >= 10_000) return false
    if (config.creatorSize === "micro" && (f < 10_000 || f >= 100_000)) return false
    if (config.creatorSize === "mega"  && f < 100_000) return false
  }

  if (config.englishOnly && video.language && !video.language.startsWith("en")) return false

  return true
}

export async function scrapeTikTok(config: ScrapeConfig): Promise<ScrapedVideo[]> {
  const perHashtag = Math.ceil((config.maxItems * 3) / config.searchTerms.length)
  const run = await client.actor("clockworks/tiktok-scraper").call({
    hashtags: config.searchTerms.map((t) => t.replace(/^#/, "").replace(/\s+/g, "")),
    resultsPerPage: perHashtag,
    maxResults: config.maxItems * 3,
    proxyConfiguration: { useApifyProxy: true },
  })

  const dataset = await client.dataset(run.defaultDatasetId).listItems({ limit: 1000 })
  console.log(`[apify] TikTok raw items: ${dataset.items.length} / total: ${dataset.total}`)
  const items = dataset.items

  const mapped: ScrapedVideo[] = items
    .filter((item: any) => item.id || item.webVideoUrl) // keep everything with an ID
    .map((item: any): ScrapedVideo => ({
      id: item.id || String(Math.random()),
      platform: "tiktok",
      caption: item.text || item.desc || "",
      coverUrl: item.videoMeta?.coverUrl || item.videoMeta?.originalCoverUrl
        || item.coverUrl || item.covers?.dynamic || item.covers?.default
        || item.mediaUrls?.[0] || "",
      videoUrl: item.videoMeta?.downloadAddr || item.videoMeta?.playAddr
        || item.videoUrl || item.downloadAddr || item.mediaUrls?.[0] || "",
      webUrl: item.webVideoUrl || `https://www.tiktok.com/@${item.authorMeta?.name}/video/${item.id}`,
      playCount: item.playCount || item.stats?.playCount || 0,
      shareCount: item.shareCount || item.stats?.shareCount || 0,
      likeCount: item.diggCount || item.stats?.diggCount || 0,
      commentCount: item.commentCount || item.stats?.commentCount || 0,
      authorName: item.authorMeta?.nickName || item.authorMeta?.name || "",
      authorHandle: item.authorMeta?.name || "",
      authorFollowers: item.authorMeta?.fans || item.authorMeta?.followerCount || 0,
      hashtags: (item.hashtags || []).map((h: any) => h.name || h),
      durationSeconds: item.videoMeta?.duration || item.duration || 0,
      createdAt: item.createTime || 0,
      audioName: item.musicMeta?.musicName || item.musicMeta?.musicAuthor || item.music?.title || "",
      isTrendingAudio: !!(item.musicMeta?.playUrl),
      language: item.textLanguage || "",
    }))

  return mapped
    .filter((v) => passesFilters(v, config))
    .slice(0, config.maxItems)
}

export async function scrapeInstagram(config: ScrapeConfig): Promise<ScrapedVideo[]> {
  const run = await client.actor("apify/instagram-hashtag-scraper").call({
    hashtags: config.searchTerms.map((t) => t.replace(/^#/, "").replace(/\s+/g, "")),
    resultsLimit: config.maxItems * 3,
  })

  const { items } = await client.dataset(run.defaultDatasetId).listItems()

  const mapped: ScrapedVideo[] = items
    .filter((item: any) => item.displayUrl || item.thumbnailUrl)
    .map((item: any): ScrapedVideo => ({
      id: item.id || item.shortCode || String(Math.random()),
      platform: "instagram",
      caption: item.caption || item.accessibility_caption || "",
      coverUrl: item.displayUrl || item.thumbnailUrl || item.previewUrl || "",
      videoUrl: item.videoUrl || item.url || "",
      webUrl: item.url || `https://www.instagram.com/p/${item.shortCode}`,
      playCount: item.videoViewCount || item.likesCount || 0,
      shareCount: 0,
      likeCount: item.likesCount || 0,
      commentCount: item.commentsCount || 0,
      authorName: item.ownerFullName || item.ownerUsername || "",
      authorHandle: item.ownerUsername || "",
      authorFollowers: item.ownerFollowersCount || 0,
      hashtags: (item.hashtags || []).map((h: any) => (typeof h === "string" ? h : h.name)),
      durationSeconds: item.videoDuration || 0,
      createdAt: item.timestamp ? Math.floor(new Date(item.timestamp).getTime() / 1000) : 0,
      audioName: item.musicInfo?.song_name || "",
      isTrendingAudio: false,
      language: "",
    }))

  return mapped
    .filter((v) => passesFilters(v, config))
    .slice(0, config.maxItems)
}

export async function scrapeVideos(config: ScrapeConfig): Promise<ScrapedVideo[]> {
  const perPlatform = Math.ceil(config.maxItems / (config.platform === "both" ? 2 : 1))
  const cfg = { ...config, maxItems: perPlatform }
  const results: ScrapedVideo[] = []

  if (config.platform === "tiktok" || config.platform === "both") {
    results.push(...await scrapeTikTok(cfg))
  }
  if (config.platform === "instagram" || config.platform === "both") {
    results.push(...await scrapeInstagram(cfg))
  }

  return results.sort((a, b) => (b.shareCount + b.likeCount) - (a.shareCount + a.likeCount))
}
