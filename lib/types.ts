export type NarrativeType = "rescue" | "stress" | "comedy" | "irony" | "plot_twist" | "power_move" | "drama" | "other"
export type CreatorSize = "nano" | "micro" | "mega" | "any"
export type DurationRange = "short" | "medium" | "long" | "any"
export type DaysOld = 7 | 30 | 90 | 0 // 0 = all time

export interface ScrapedVideo {
  id: string
  platform: "tiktok" | "instagram"
  caption: string
  coverUrl: string
  videoUrl: string
  webUrl: string
  playCount: number
  shareCount: number
  likeCount: number
  commentCount: number
  authorName: string
  authorHandle: string
  authorFollowers: number
  hashtags: string[]
  durationSeconds: number
  createdAt: number // unix timestamp
  audioName?: string
  isTrendingAudio?: boolean
  language?: string
}

export interface KammieAngle {
  score: number
  narrativeType: NarrativeType
  hasTalking: boolean
  headline: string
  narrative: string
  hook: string
  setupText: string
  punchline: string
  logoPlacement: string
  caption: string
  hashtags: string[]
  callToAction: string
}

export interface AnalyzedVideo extends ScrapedVideo {
  analysis: KammieAngle | null
  analyzing?: boolean
  error?: string
  bookmarked?: boolean
  used?: boolean
}

export interface ScrapeConfig {
  platform: "tiktok" | "instagram" | "both"
  searchTerms: string[]
  maxItems: number
  minViews: number
  minShares: number
  durationRange: DurationRange
  daysOld: DaysOld
  creatorSize: CreatorSize
  englishOnly: boolean
}
