"use client"

import { useState, useCallback, useEffect } from "react"
import { AnalyzedVideo, ScrapeConfig, NarrativeType, CreatorSize, DurationRange, DaysOld } from "@/lib/types"
import VideoCard from "@/components/VideoCard"

const PLATFORM_OPTIONS = [
  { value: "tiktok",     label: "TikTok" },
  { value: "instagram",  label: "Instagram" },
  { value: "both",       label: "Both" },
] as const

const NARRATIVE_TYPES: { value: NarrativeType | "all"; label: string; emoji: string }[] = [
  { value: "all",        label: "All types",   emoji: "🎬" },
  { value: "rescue",     label: "Rescue",      emoji: "🦸" },
  { value: "stress",     label: "Stress",      emoji: "😤" },
  { value: "comedy",     label: "Comedy",      emoji: "😂" },
  { value: "irony",      label: "Irony",       emoji: "🙃" },
  { value: "plot_twist", label: "Plot twist",  emoji: "😱" },
  { value: "power_move", label: "Power move",  emoji: "💪" },
  { value: "drama",      label: "Drama",       emoji: "🎭" },
]

const PRESET_SEARCHES = [
  "corporatehumor", "workfromhome", "bossmemes",
  "sales", "startuplife", "emailmarketing", "agencylife", "entrepreneur",
]

const VIEW_PRESETS: { label: string; value: number }[] = [
  { label: "Any",   value: 0 },
  { label: "100K+", value: 100_000 },
  { label: "500K+", value: 500_000 },
  { label: "1M+",   value: 1_000_000 },
  { label: "5M+",   value: 5_000_000 },
]

const SHARE_PRESETS: { label: string; value: number }[] = [
  { label: "Any",  value: 0 },
  { label: "1K+",  value: 1_000 },
  { label: "5K+",  value: 5_000 },
  { label: "10K+", value: 10_000 },
]

const DAYS_OPTIONS: { label: string; value: DaysOld }[] = [
  { label: "All time", value: 0 },
  { label: "7 days",   value: 7 },
  { label: "30 days",  value: 30 },
  { label: "90 days",  value: 90 },
]

const DURATION_OPTIONS: { label: string; value: DurationRange; hint: string }[] = [
  { label: "Any",     value: "any",    hint: "" },
  { label: "Short",   value: "short",  hint: "< 15s" },
  { label: "Medium",  value: "medium", hint: "15–45s" },
  { label: "Long",    value: "long",   hint: "> 45s" },
]

const CREATOR_OPTIONS: { label: string; value: CreatorSize; hint: string }[] = [
  { label: "Any",   value: "any",   hint: "" },
  { label: "Nano",  value: "nano",  hint: "< 10K" },
  { label: "Micro", value: "micro", hint: "10K–100K" },
  { label: "Mega",  value: "mega",  hint: "> 100K" },
]

type SortMode = "score" | "engagement" | "default"

const STORAGE_KEY = "kammie-content-videos"

function loadSaved(): AnalyzedVideo[] {
  if (typeof window === "undefined") return []
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]") } catch { return [] }
}

export default function Home() {
  // scrape config
  const [platform, setPlatform]       = useState<ScrapeConfig["platform"]>("tiktok")
  const [searchInput, setSearchInput] = useState("")
  const [searchTerms, setSearchTerms] = useState<string[]>(["corporatehumor", "agencylife"])
  const [maxItems, setMaxItems]       = useState(12)
  const [minViews, setMinViews]       = useState(0)
  const [minShares, setMinShares]     = useState(0)
  const [durationRange, setDurationRange] = useState<DurationRange>("any")
  const [daysOld, setDaysOld]         = useState<DaysOld>(0)
  const [creatorSize, setCreatorSize] = useState<CreatorSize>("any")
  const [englishOnly, setEnglishOnly] = useState(true)
  const [autoAnalyze, setAutoAnalyze] = useState(true)

  // results state
  const [videos, setVideos]           = useState<AnalyzedVideo[]>([])
  const [scraping, setScraping]       = useState(false)
  const [scrapeError, setScrapeError] = useState<string | null>(null)
  const [initialized, setInitialized] = useState(false)

  // post-analysis filters
  const [sortMode, setSortMode]               = useState<SortMode>("default")
  const [filterMinScore, setFilterMinScore]   = useState(0)
  const [filterNarrative, setFilterNarrative] = useState<NarrativeType | "all">("all")
  const [showBookmarkedOnly, setShowBookmarkedOnly] = useState(false)
  const [hideUsed, setHideUsed]               = useState(false)
  const [hideTalking, setHideTalking]         = useState(true)
  const [showFilters, setShowFilters]         = useState(false)

  // persist full library across sessions
  useEffect(() => { setVideos(loadSaved()); setInitialized(true) }, [])
  useEffect(() => {
    if (initialized) localStorage.setItem(STORAGE_KEY, JSON.stringify(videos))
  }, [videos, initialized])

  const addTerm = (term: string) => {
    const t = term.trim().replace(/^#/, "").replace(/\s+/g, "").toLowerCase()
    if (!t || searchTerms.includes(t)) return
    setSearchTerms((p) => [...p, t])
  }

  const removeTerm = (term: string) => setSearchTerms((p) => p.filter((t) => t !== term))

  const analyzeOne = useCallback(async (id: string, videoData?: AnalyzedVideo) => {
    const video = videoData ?? videos.find((v) => v.id === id)
    if (!video) return
    setVideos((p) => p.map((v) => v.id === id ? { ...v, analyzing: true, error: undefined } : v))
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(video),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Analysis failed")
      setVideos((p) => p.map((v) => v.id === id ? { ...v, analysis: data.analysis, analyzing: false } : v))
    } catch (err: any) {
      setVideos((p) => p.map((v) => v.id === id ? { ...v, analyzing: false, error: err.message } : v))
    }
  }, [videos])

  const toggleBookmark = (id: string) =>
    setVideos((p) => p.map((v) => v.id === id ? { ...v, bookmarked: !v.bookmarked } : v))

  const toggleUsed = (id: string) =>
    setVideos((p) => p.map((v) => v.id === id ? { ...v, used: !v.used } : v))

  const scrapeAndAnalyze = async () => {
    if (!searchTerms.length) return
    setScraping(true)
    setScrapeError(null)

    const config: ScrapeConfig = {
      platform, searchTerms, maxItems,
      minViews, minShares, durationRange, daysOld, creatorSize, englishOnly,
    }

    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Scrape failed")

      const fresh: AnalyzedVideo[] = data.videos.map((v: any) => ({ ...v, analysis: null }))
      setVideos((prev) => {
        const existingIds = new Set(prev.map((v) => v.id))
        const newVideos = fresh.filter((v) => !existingIds.has(v.id))
        return [...prev, ...newVideos]
      })
      setScraping(false)

      if (autoAnalyze) {
        const toAnalyze = fresh.filter((v) => !videos.find((existing) => existing.id === v.id && existing.analysis))
        for (const video of toAnalyze) {
          setVideos((p) => p.map((v) => v.id === video.id ? { ...v, analyzing: true } : v))
          try {
            const r = await fetch("/api/analyze", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(video),
            })
            const d = await r.json()
            setVideos((p) => p.map((v) =>
              v.id === video.id
                ? { ...v, analysis: r.ok ? d.analysis : null, analyzing: false, error: r.ok ? undefined : d.error }
                : v
            ))
          } catch (e: any) {
            setVideos((p) => p.map((v) => v.id === video.id ? { ...v, analyzing: false, error: e.message } : v))
          }
        }
      }
    } catch (err: any) {
      setScrapeError(err.message)
      setScraping(false)
    }
  }

  const analyzed   = videos.filter((v) => v.analysis)
  const highFit    = analyzed.filter((v) => v.analysis!.score >= 8)
  const bookmarked = videos.filter((v) => v.bookmarked)

  const sorted = [...videos]
    .filter((v) => {
      if (hideUsed && v.used) return false
      if (showBookmarkedOnly && !v.bookmarked) return false
      if (!v.analysis) return filterMinScore === 0 && filterNarrative === "all"
      if (v.analysis.score < filterMinScore) return false
      if (filterNarrative !== "all" && v.analysis.narrativeType !== filterNarrative) return false
      if (hideTalking && v.analysis.hasTalking) return false
      return true
    })
    .sort((a, b) => {
      if (sortMode === "score")      return (b.analysis?.score ?? 0) - (a.analysis?.score ?? 0)
      if (sortMode === "engagement") return (b.shareCount + b.likeCount) - (a.shareCount + a.likeCount)
      return 0
    })

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      {/* Header */}
      <header className="border-b border-zinc-800/60 bg-zinc-950/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center text-white text-xs font-bold">K</div>
            <span className="font-semibold text-sm text-zinc-100">Kammie Content AI</span>
            <span className="text-zinc-600 text-xs hidden sm:block">/ Viral Clip Finder</span>
          </div>
          <div className="flex items-center gap-3 text-xs text-zinc-500">
            {bookmarked.length > 0 && (
              <button
                onClick={() => setShowBookmarkedOnly(!showBookmarkedOnly)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors
                  ${showBookmarkedOnly ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" : "hover:text-zinc-300"}`}
              >
                🔖 {bookmarked.length} saved
              </button>
            )}
            {analyzed.length > 0 && (
              <>
                <span className="text-emerald-400 font-semibold">{highFit.length} strong fits</span>
                <span>·</span>
                <span>{analyzed.length}/{videos.length} analyzed</span>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">

        {/* Config panel */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold">Find Viral Clips</span>
              <span className="text-zinc-500 text-sm hidden sm:block">Claude scores each for Kammie fit</span>
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`text-xs px-3 py-1.5 rounded-lg border transition-colors flex items-center gap-1.5
                ${showFilters ? "border-violet-500/40 text-violet-300 bg-violet-600/10" : "border-zinc-700 text-zinc-400 hover:text-zinc-200"}`}
            >
              ⚙ {showFilters ? "Hide" : "Show"} filters
            </button>
          </div>

          {/* Row 1: platform + count + auto-analyze */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Platform</label>
              <div className="flex rounded-xl overflow-hidden border border-zinc-700">
                {PLATFORM_OPTIONS.map((opt) => (
                  <button key={opt.value} onClick={() => setPlatform(opt.value)}
                    className={`flex-1 py-2 text-sm font-medium transition-colors
                      ${platform === opt.value ? "bg-violet-600 text-white" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"}`}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">
                Videos — <span className="text-zinc-200">{maxItems}</span>
              </label>
              <input type="range" min={5} max={50} step={5} value={maxItems}
                onChange={(e) => setMaxItems(Number(e.target.value))}
                className="w-full accent-violet-500 mt-2" />
              <div className="flex justify-between text-[10px] text-zinc-600">
                <span>5</span><span>25</span><span>50</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Auto-analyze</label>
              <button onClick={() => setAutoAnalyze(!autoAnalyze)}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all
                  ${autoAnalyze ? "bg-violet-600/20 border-violet-500/40 text-violet-300" : "bg-zinc-800 border-zinc-700 text-zinc-400"}`}>
                <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors
                  ${autoAnalyze ? "border-violet-400 bg-violet-500" : "border-zinc-600"}`}>
                  {autoAnalyze && <span className="w-2 h-2 rounded-full bg-white block" />}
                </span>
                {autoAnalyze ? "On — Claude analyzes all" : "Off — analyze manually"}
              </button>
            </div>
          </div>

          {/* Expanded filters */}
          {showFilters && (
            <div className="border-t border-zinc-800 pt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">

              {/* Min views */}
              <div className="flex flex-col gap-2">
                <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Min views</label>
                <div className="flex flex-wrap gap-1">
                  {VIEW_PRESETS.map((p) => (
                    <button key={p.value} onClick={() => setMinViews(p.value)}
                      className={`text-xs px-2 py-1 rounded-lg transition-colors
                        ${minViews === p.value ? "bg-violet-600/30 text-violet-300 border border-violet-500/40" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-700"}`}>
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Min shares */}
              <div className="flex flex-col gap-2">
                <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Min shares</label>
                <div className="flex flex-wrap gap-1">
                  {SHARE_PRESETS.map((p) => (
                    <button key={p.value} onClick={() => setMinShares(p.value)}
                      className={`text-xs px-2 py-1 rounded-lg transition-colors
                        ${minShares === p.value ? "bg-violet-600/30 text-violet-300 border border-violet-500/40" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-700"}`}>
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Duration */}
              <div className="flex flex-col gap-2">
                <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Duration</label>
                <div className="flex flex-wrap gap-1">
                  {DURATION_OPTIONS.map((o) => (
                    <button key={o.value} onClick={() => setDurationRange(o.value)}
                      className={`text-xs px-2 py-1 rounded-lg transition-colors
                        ${durationRange === o.value ? "bg-violet-600/30 text-violet-300 border border-violet-500/40" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-700"}`}>
                      {o.label}{o.hint && <span className="text-zinc-500 ml-1">{o.hint}</span>}
                    </button>
                  ))}
                </div>
              </div>

              {/* Date range */}
              <div className="flex flex-col gap-2">
                <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Posted within</label>
                <div className="flex flex-wrap gap-1">
                  {DAYS_OPTIONS.map((o) => (
                    <button key={o.value} onClick={() => setDaysOld(o.value)}
                      className={`text-xs px-2 py-1 rounded-lg transition-colors
                        ${daysOld === o.value ? "bg-violet-600/30 text-violet-300 border border-violet-500/40" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-700"}`}>
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Creator size */}
              <div className="flex flex-col gap-2">
                <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Creator size</label>
                <div className="flex flex-wrap gap-1">
                  {CREATOR_OPTIONS.map((o) => (
                    <button key={o.value} onClick={() => setCreatorSize(o.value)}
                      className={`text-xs px-2 py-1 rounded-lg transition-colors
                        ${creatorSize === o.value ? "bg-violet-600/30 text-violet-300 border border-violet-500/40" : "bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-700"}`}>
                      {o.label}{o.hint && <span className="text-zinc-500 ml-1">{o.hint}</span>}
                    </button>
                  ))}
                </div>
              </div>

              {/* English only */}
              <div className="flex flex-col gap-2">
                <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Language</label>
                <button onClick={() => setEnglishOnly(!englishOnly)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-all w-fit
                    ${englishOnly ? "bg-violet-600/20 border-violet-500/40 text-violet-300" : "bg-zinc-800 border-zinc-700 text-zinc-400"}`}>
                  <span className={`w-3 h-3 rounded-full border transition-colors flex items-center justify-center
                    ${englishOnly ? "border-violet-400 bg-violet-500" : "border-zinc-600"}`}>
                    {englishOnly && <span className="w-1.5 h-1.5 rounded-full bg-white block" />}
                  </span>
                  English only
                </button>
              </div>
            </div>
          )}

          {/* Search terms */}
          <div className="flex flex-col gap-3">
            <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Search Terms / Hashtags</label>
            <div className="flex gap-2">
              <input type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTerm(searchInput); setSearchInput("") } }}
                placeholder="Type term and press Enter…"
                className="flex-1 bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-violet-500 transition-colors" />
              <button onClick={() => { addTerm(searchInput); setSearchInput("") }}
                className="px-4 py-2 rounded-xl bg-zinc-700 hover:bg-zinc-600 text-sm text-zinc-200 transition-colors">
                Add
              </button>
            </div>

            {searchTerms.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {searchTerms.map((term) => (
                  <span key={term} className="flex items-center gap-1.5 px-3 py-1 bg-zinc-800 border border-zinc-700 rounded-full text-sm text-zinc-200">
                    #{term}
                    <button onClick={() => removeTerm(term)} className="text-zinc-500 hover:text-zinc-300 leading-none">&times;</button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <span className="text-xs text-zinc-600 self-center">Presets:</span>
              {PRESET_SEARCHES.map((p) => (
                <button key={p} onClick={() => addTerm(p)} disabled={searchTerms.includes(p)}
                  className="text-xs px-2.5 py-1 rounded-full border border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
                  {p}
                </button>
              ))}
            </div>
          </div>

          {scrapeError && (
            <div className="bg-red-950/40 border border-red-800/40 rounded-xl px-4 py-3 text-sm text-red-400">
              {scrapeError}
            </div>
          )}

          <button onClick={scrapeAndAnalyze} disabled={scraping || !searchTerms.length}
            className="w-full py-3 rounded-xl font-semibold text-sm bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors flex items-center justify-center gap-2">
            {scraping ? (
              <><span className="animate-spin text-base leading-none">◌</span>Scraping + analyzing clips…</>
            ) : "Find & Analyze Clips"}
          </button>
        </div>

        {/* Results controls */}
        {videos.length > 0 && (
          <div className="flex flex-col gap-3">
            {/* Narrative type filter chips */}
            {analyzed.length > 0 && (
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs text-zinc-500">Filter:</span>
                {NARRATIVE_TYPES.map((n) => {
                  const count = n.value === "all"
                    ? analyzed.length
                    : analyzed.filter((v) => v.analysis?.narrativeType === n.value).length
                  if (count === 0 && n.value !== "all") return null
                  return (
                    <button key={n.value} onClick={() => setFilterNarrative(n.value)}
                      className={`text-xs px-3 py-1.5 rounded-full border transition-colors flex items-center gap-1
                        ${filterNarrative === n.value
                          ? "bg-violet-600/30 text-violet-300 border-violet-500/40"
                          : "border-zinc-700 text-zinc-400 hover:text-zinc-200"}`}>
                      {n.emoji} {n.label}
                      <span className={`ml-1 ${filterNarrative === n.value ? "text-violet-400" : "text-zinc-600"}`}>
                        {count}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}

            {/* Sort + score + used/bookmarked */}
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="text-sm text-zinc-400">
                <span className="text-zinc-100 font-semibold">{sorted.length}</span> clips
                {highFit.length > 0 && <span className="ml-2 text-emerald-400">· {highFit.length} strong fits</span>}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {/* Sort */}
                <div className="flex items-center gap-1">
                  {(["default", "score", "engagement"] as SortMode[]).map((mode) => (
                    <button key={mode} onClick={() => setSortMode(mode)}
                      className={`text-xs px-2.5 py-1.5 rounded-lg transition-colors capitalize
                        ${sortMode === mode ? "bg-violet-600/30 text-violet-300 border border-violet-500/40" : "text-zinc-500 hover:text-zinc-300"}`}>
                      {mode === "default" ? "Default" : mode === "score" ? "Best fit" : "Engagement"}
                    </button>
                  ))}
                </div>

                {/* Min score */}
                <select value={filterMinScore} onChange={(e) => setFilterMinScore(Number(e.target.value))}
                  className="text-xs bg-zinc-800 border border-zinc-700 rounded-lg px-2 py-1.5 text-zinc-300">
                  <option value={0}>All scores</option>
                  <option value={6}>6+ only</option>
                  <option value={7}>7+ only</option>
                  <option value={8}>8+ only</option>
                </select>

                {/* Hide talking */}
                <button onClick={() => setHideTalking(!hideTalking)}
                  className={`text-xs px-2.5 py-1.5 rounded-lg border transition-colors
                    ${hideTalking ? "bg-red-950/40 text-red-400 border-red-800/40" : "border-zinc-700 text-zinc-500 hover:text-zinc-300"}`}>
                  {hideTalking ? "🔇 Hiding talkers" : "🔇 Hide talking"}
                </button>

                {/* Hide used */}
                <button onClick={() => setHideUsed(!hideUsed)}
                  className={`text-xs px-2.5 py-1.5 rounded-lg border transition-colors
                    ${hideUsed ? "bg-zinc-700 text-zinc-200 border-zinc-600" : "border-zinc-700 text-zinc-500 hover:text-zinc-300"}`}>
                  {hideUsed ? "✓ Hiding used" : "Hide used"}
                </button>

                {/* Clear library */}
                <button
                  onClick={() => { if (confirm("Clear all saved videos?")) { setVideos([]); localStorage.removeItem(STORAGE_KEY) } }}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-zinc-700 text-zinc-600 hover:text-red-400 hover:border-red-800/40 transition-colors">
                  Clear all
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Grid */}
        {sorted.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {sorted.map((video) => (
              <VideoCard key={video.id} video={video}
                onAnalyze={() => analyzeOne(video.id)}
                onBookmark={() => toggleBookmark(video.id)}
                onMarkUsed={() => toggleUsed(video.id)} />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!scraping && videos.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
            <div className="text-5xl opacity-30">🎬</div>
            <p className="text-zinc-400 text-sm max-w-xs">
              Add search terms and hit <strong className="text-zinc-200">Find & Analyze Clips</strong>.<br />
              Claude scores each video for Kammie content potential.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
