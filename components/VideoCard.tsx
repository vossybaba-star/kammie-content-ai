"use client"

import { useState } from "react"
import { AnalyzedVideo, NarrativeType } from "@/lib/types"

const SCORE_COLOR = (s: number) =>
  s >= 8 ? "text-emerald-400 border-emerald-400/40 bg-emerald-400/10"
  : s >= 6 ? "text-amber-400 border-amber-400/40 bg-amber-400/10"
  : "text-zinc-500 border-zinc-700 bg-zinc-800/50"

const SCORE_LABEL = (s: number) =>
  s >= 8 ? "Strong fit" : s >= 6 ? "Possible" : "Weak fit"

const NARRATIVE_EMOJI: Record<NarrativeType, string> = {
  rescue:     "🦸",
  stress:     "😤",
  comedy:     "😂",
  irony:      "🙃",
  plot_twist: "😱",
  power_move: "💪",
  drama:      "🎭",
  other:      "🎬",
}

const fmt = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
  : n >= 1_000 ? `${(n / 1_000).toFixed(1)}K`
  : String(n)

interface Props {
  video: AnalyzedVideo
  onAnalyze: () => void
  onBookmark: () => void
  onMarkUsed: () => void
}

export default function VideoCard({ video, onAnalyze, onBookmark, onMarkUsed }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  const copy = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text)
    setCopied(label)
    setTimeout(() => setCopied(null), 1800)
  }

  const { analysis } = video

  return (
    <div className={`rounded-2xl border transition-all duration-300 overflow-hidden flex flex-col relative
      ${video.used ? "opacity-40" : ""}
      ${analysis && analysis.score >= 8
        ? "border-emerald-500/30 bg-gradient-to-b from-emerald-950/30 to-zinc-900"
        : "border-zinc-800 bg-zinc-900"
      }`}>

      {/* Bookmark + Used buttons */}
      <div className="absolute top-2 right-10 z-10 flex gap-1">
        {/* used handled below via score badge area */}
      </div>

      {/* Thumbnail */}
      <div className="relative aspect-[9/16] max-h-64 w-full overflow-hidden bg-zinc-800 shrink-0">
        {video.coverUrl ? (
          <img src={video.coverUrl} alt={video.caption.slice(0, 60)}
            className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-zinc-600 text-sm">No thumbnail</div>
        )}

        {/* Platform badge */}
        <span className={`absolute top-2 left-2 text-xs font-semibold px-2 py-0.5 rounded-full
          ${video.platform === "tiktok" ? "bg-black/80 text-white" : "bg-gradient-to-r from-purple-600 to-pink-500 text-white"}`}>
          {video.platform === "tiktok" ? "TikTok" : "IG"}
        </span>

        {/* Score badge */}
        {analysis && (
          <span className={`absolute top-2 right-2 text-sm font-bold px-2.5 py-0.5 rounded-full border ${SCORE_COLOR(analysis.score)}`}>
            {analysis.score}/10
          </span>
        )}

        {/* Duration badge */}
        {video.durationSeconds > 0 && (
          <span className="absolute bottom-8 right-2 text-[10px] bg-black/70 text-zinc-300 px-1.5 py-0.5 rounded">
            {video.durationSeconds}s
          </span>
        )}

        {/* Stats bar */}
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 to-transparent px-3 py-2 flex gap-3 text-xs text-zinc-300">
          <span>▶ {fmt(video.playCount)}</span>
          <span>♥ {fmt(video.likeCount)}</span>
          <span>↗ {fmt(video.shareCount)}</span>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 flex flex-col gap-3 flex-1">
        {/* Author + actions */}
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-zinc-400 text-xs">@{video.authorHandle}</span>
            {video.authorFollowers > 0 && (
              <span className="text-zinc-600 text-[10px]">{fmt(video.authorFollowers)} followers</span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {/* Bookmark */}
            <button onClick={onBookmark} title={video.bookmarked ? "Remove bookmark" : "Bookmark"}
              className={`p-1.5 rounded-lg transition-colors text-sm
                ${video.bookmarked ? "text-amber-400 bg-amber-400/10" : "text-zinc-600 hover:text-zinc-300"}`}>
              {video.bookmarked ? "🔖" : "🏷"}
            </button>
            {/* Mark used */}
            <button onClick={onMarkUsed} title={video.used ? "Mark as unused" : "Mark as used"}
              className={`p-1.5 rounded-lg transition-colors text-sm
                ${video.used ? "text-zinc-500 bg-zinc-700/50" : "text-zinc-600 hover:text-zinc-300"}`}>
              {video.used ? "✓" : "○"}
            </button>
            {/* View original */}
            <a href={video.webUrl} target="_blank" rel="noopener noreferrer"
              className="p-1.5 rounded-lg text-zinc-600 hover:text-zinc-300 transition-colors text-xs">
              ↗
            </a>
          </div>
        </div>

        {/* Audio */}
        {video.audioName && (
          <div className="flex items-center gap-1.5 text-[10px] text-zinc-500">
            <span>♪</span>
            <span className="truncate">{video.audioName}</span>
            {video.isTrendingAudio && <span className="text-violet-400 font-medium">trending</span>}
          </div>
        )}

        {/* Caption */}
        <p className="text-zinc-300 text-sm leading-snug line-clamp-3">{video.caption || "No caption"}</p>

        {/* Not analyzed yet */}
        {!analysis && !video.analyzing && !video.error && (
          <button onClick={onAnalyze}
            className="mt-auto w-full py-2 rounded-xl text-sm font-semibold bg-violet-600 hover:bg-violet-500 text-white transition-colors">
            Analyze for Kammie
          </button>
        )}

        {/* Loading */}
        {video.analyzing && (
          <div className="mt-auto flex items-center justify-center gap-2 py-2 text-sm text-zinc-400">
            <span className="animate-spin text-base">◌</span>
            Claude analyzing…
          </div>
        )}

        {/* Error */}
        {video.error && (
          <div className="mt-auto text-xs text-red-400 bg-red-950/30 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
            <span className="truncate">{video.error}</span>
            <button onClick={onAnalyze} className="text-zinc-400 hover:text-zinc-200 shrink-0">↺ Retry</button>
          </div>
        )}

        {/* Analysis */}
        {analysis && (
          <div className="flex flex-col gap-3 mt-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${SCORE_COLOR(analysis.score)}`}>
                {SCORE_LABEL(analysis.score)}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                {NARRATIVE_EMOJI[analysis.narrativeType]} {analysis.narrativeType.replace("_", " ")}
              </span>
              {analysis.hasTalking && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-red-950/40 text-red-400 border border-red-800/40">
                  🔇 talking
                </span>
              )}
            </div>

            <p className="text-zinc-300 text-sm font-medium leading-snug">{analysis.headline}</p>
            <p className="text-zinc-500 text-xs leading-relaxed">{analysis.narrative}</p>

            <button onClick={() => setExpanded(!expanded)}
              className="text-xs text-violet-400 hover:text-violet-300 text-left transition-colors">
              {expanded ? "▲ Hide copy" : "▼ Show full copy"}
            </button>

            {expanded && (
              <div className="flex flex-col gap-2 text-xs">
                {[
                  { label: "Hook",           value: analysis.hook },
                  { label: "Setup",          value: analysis.setupText },
                  { label: "Punchline",      value: analysis.punchline },
                  { label: "Logo placement", value: analysis.logoPlacement },
                  { label: "CTA",            value: analysis.callToAction },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-zinc-800/60 rounded-xl p-3 flex flex-col gap-1">
                    <span className="text-zinc-500 font-semibold uppercase tracking-wider text-[10px]">{label}</span>
                    <p className="text-zinc-200 leading-snug">{value}</p>
                  </div>
                ))}

                <div className="bg-zinc-800/60 rounded-xl p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 font-semibold uppercase tracking-wider text-[10px]">Caption</span>
                    <button
                      onClick={() => copy(analysis.caption + "\n\n" + analysis.hashtags.map(h => `#${h}`).join(" "), "caption")}
                      className="text-zinc-500 hover:text-violet-400 transition-colors text-[10px]">
                      {copied === "caption" ? "✓ Copied" : "Copy all"}
                    </button>
                  </div>
                  <p className="text-zinc-200 leading-snug whitespace-pre-wrap">{analysis.caption}</p>
                  <p className="text-violet-400/80 text-[10px]">{analysis.hashtags.map(h => `#${h}`).join(" ")}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
