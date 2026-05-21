import { NextRequest, NextResponse } from "next/server"
import { analyzeVideoForKammie } from "@/lib/claude"
import { ScrapedVideo } from "@/lib/types"

export const maxDuration = 60

export async function POST(req: NextRequest) {
  try {
    const video: ScrapedVideo = await req.json()
    const analysis = await analyzeVideoForKammie(video)
    return NextResponse.json({ analysis })
  } catch (err: any) {
    console.error("Analyze error:", err)
    return NextResponse.json({ error: err.message || "Analysis failed" }, { status: 500 })
  }
}
