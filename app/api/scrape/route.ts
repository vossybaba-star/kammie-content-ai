import { NextRequest, NextResponse } from "next/server"
import { scrapeVideos } from "@/lib/apify"
import { ScrapeConfig } from "@/lib/types"

export const maxDuration = 300

export async function POST(req: NextRequest) {
  try {
    const config: ScrapeConfig = await req.json()

    if (!config.searchTerms?.length) {
      return NextResponse.json({ error: "searchTerms required" }, { status: 400 })
    }

    const videos = await scrapeVideos(config)
    return NextResponse.json({ videos })
  } catch (err: any) {
    console.error("Scrape error:", err)
    return NextResponse.json({ error: err.message || "Scrape failed" }, { status: 500 })
  }
}
