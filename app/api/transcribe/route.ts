import { NextRequest, NextResponse } from "next/server";

const ELEVENLABS_STT_URL = "https://api.elevenlabs.io/v1/speech-to-text";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const audioFile = formData.get("audio") as Blob;

    if (!audioFile) {
      return NextResponse.json(
        { error: "Audio file is required" },
        { status: 400 }
      );
    }

    // Use ElevenLabs Speech-to-Text for best accuracy + deeper ElevenLabs integration
    const langCode = formData.get("language") as string || "eng";
    const elForm = new FormData();
    elForm.append("file", audioFile, "recording.webm");
    elForm.append("model_id", "scribe_v1");
    elForm.append("language_code", langCode);

    const response = await fetch(ELEVENLABS_STT_URL, {
      method: "POST",
      headers: {
        "xi-api-key": process.env.ELEVENLABS_API_KEY || "",
      },
      body: elForm,
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("ElevenLabs STT error:", errText);
      throw new Error("ElevenLabs STT failed");
    }

    const result = await response.json();
    const transcript = result.text?.trim() || "[inaudible]";

    return NextResponse.json({ transcript });
  } catch (error) {
    console.error("Transcription error:", error);
    return NextResponse.json(
      { error: "Failed to transcribe audio" },
      { status: 500 }
    );
  }
}
