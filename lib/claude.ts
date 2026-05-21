import Anthropic from "@anthropic-ai/sdk"
import { ScrapedVideo, KammieAngle } from "./types"

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function analyzeVideoForKammie(video: ScrapedVideo): Promise<KammieAngle> {
  const imageData = await fetchImageAsBase64(video.coverUrl)

  const prompt = `You are a viral marketing strategist for Kammie — a B2B SaaS that automates outbound email lead generation for marketing agencies, branding studios, IT firms, and fractional consultants.

Kammie helps agency owners stop drowning in manual cold outreach. It finds leads and handles the email sequence automatically.

You're looking at a viral TikTok/Instagram video thumbnail and its caption to determine if it can be repurposed as funny/ironic/dramatic Kammie marketing content.

Caption: "${video.caption}"
Platform: ${video.platform}
Views: ${video.playCount.toLocaleString()} | Shares: ${video.shareCount.toLocaleString()} | Likes: ${video.likeCount.toLocaleString()}
Duration: ${video.durationSeconds}s
${video.audioName ? `Audio: "${video.audioName}"` : ""}

Analyze the visual scene. Look for:
- Dramatic rescues or saves → Kammie saves you from manual outreach
- Someone stressed/overwhelmed → Kammie fixes the chaos
- Ironic situations → doing it the hard way when Kammie exists
- Comedic failures → what happens without Kammie
- Power/authority moments → Kammie as the boss move
- Plot twists or unexpected reversals
- Before/after scenarios

narrativeType must be one of exactly: "rescue", "stress", "comedy", "irony", "plot_twist", "power_move", "drama", "other"

hasTalking: true if the video likely has someone speaking directly to camera, voiceover narration, or dialogue. False if it appears to be silent, music-only, or uses background audio. Check: caption style (spoken-word tone), thumbnail (person facing camera mouth open), original audio flag. Videos with talking CANNOT be repurposed for Kammie — they're unusable.

Respond ONLY with valid JSON matching this exact structure:
{
  "score": <1-10, where 8+ means strong Kammie fit>,
  "narrativeType": "<one of the types above>",
  "hasTalking": <true or false>,
  "headline": "<one punchy line describing the angle>",
  "narrative": "<1-2 sentences explaining the comedic/ironic connection to Kammie>",
  "hook": "<text overlay for first 2-3 seconds of the video>",
  "setupText": "<text shown during the video to set up the pain point>",
  "punchline": "<Kammie reveal text — the payoff>",
  "logoPlacement": "<where/when to place the Kammie logo in the scene>",
  "caption": "<full post caption with emojis and storytelling>",
  "hashtags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "callToAction": "<CTA line at the end>"
}`

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: imageData.mediaType, data: imageData.data },
          },
          { type: "text", text: prompt },
        ],
      },
    ],
  })

  const text = response.content[0].type === "text" ? response.content[0].text : ""
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error("No JSON in Claude response")
  return JSON.parse(jsonMatch[0]) as KammieAngle
}

async function fetchImageAsBase64(url: string): Promise<{ data: string; mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" }> {
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; KammieBot/1.0)" },
  })
  const buffer = await response.arrayBuffer()
  const base64 = Buffer.from(buffer).toString("base64")
  const contentType = response.headers.get("content-type") || "image/jpeg"
  const mediaType = contentType.includes("png") ? "image/png"
    : contentType.includes("webp") ? "image/webp"
    : contentType.includes("gif") ? "image/gif"
    : "image/jpeg"
  return { data: base64, mediaType }
}
