import { NextRequest, NextResponse } from "next/server";

const ELEVENLABS_STREAM_URL = "https://api.elevenlabs.io/v1/text-to-speech";

export async function POST(request: NextRequest) {
  try {
    const { text: rawText, voiceId } = await request.json();

    // Strip stage directions like *chuckles* or *leans forward* before TTS
    const text = (rawText || "").replace(/\*[^*]+\*/g, "").replace(/\s{2,}/g, " ").trim();

    if (!text) {
      return NextResponse.json(
        { error: "Text is required" },
        { status: 400 }
      );
    }

    const selectedVoiceId = voiceId || "JBFqnCBsd6RMkjVDRZzb";

    // Use streaming endpoint — turbo_v2_5 for speed, latency=3 for fastest response
    const response = await fetch(
      `${ELEVENLABS_STREAM_URL}/${selectedVoiceId}/stream?optimize_streaming_latency=3&output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": process.env.ELEVENLABS_API_KEY || "",
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_turbo_v2_5",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
            style: 0.0,
            use_speaker_boost: true,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("ElevenLabs API error:", errorText);
      return NextResponse.json(
        { error: "Speech synthesis failed" },
        { status: 500 }
      );
    }

    // Pass through the streaming audio directly
    return new Response(response.body, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Transfer-Encoding": "chunked",
      },
    });
  } catch (error) {
    console.error("Synthesis error:", error);
    return NextResponse.json(
      { error: "Failed to synthesize speech" },
      { status: 500 }
    );
  }
}
