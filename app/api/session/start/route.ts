import { NextRequest, NextResponse } from "next/server";
import { Mistral } from "@mistralai/mistralai";
import { v4 as uuidv4 } from "uuid";
import { getCharacterPrompt } from "@/lib/prompts";
import { Category } from "@/lib/types";

const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

export async function POST(request: NextRequest) {
  try {
    const { category, context, userBackground } = await request.json();

    if (!category || !context) {
      return NextResponse.json(
        { error: "Category and context are required" },
        { status: 400 }
      );
    }

    const sessionId = uuidv4();

    // Step 1: Generate character name FIRST so the opening message uses the same name
    const nameResponse = await client.chat.complete({
      model: "mistral-large-latest",
      messages: [
        {
          role: "user",
          content: `Given this ${category} scenario: "${context.substring(0, 200)}", generate a realistic character name and role title. Respond with ONLY JSON: {"name": "FirstName", "role": "their role title"}`,
        },
      ],
      temperature: 0.7,
      maxTokens: 50,
      responseFormat: { type: "json_object" },
    });

    let characterName = "Alex";
    let characterRole = "Your practice partner";

    try {
      const nameData = JSON.parse(
        nameResponse.choices?.[0]?.message?.content as string
      );
      characterName = nameData.name || "Alex";
      characterRole = nameData.role || "Your practice partner";
    } catch {
      // Use defaults
    }

    // Step 2: Build system prompt with the generated name
    const systemPrompt = getCharacterPrompt(
      category as Category,
      context,
      userBackground || ""
    );

    // Step 3: Generate opening message — explicitly tell the LLM what name to use
    const response = await client.chat.complete({
      model: "mistral-large-latest",
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `Start the session. Your name is ${characterName} and your role is ${characterRole}. Introduce yourself as ${characterName} and begin with your opening question or statement. Keep it to 2-3 sentences max. You MUST use the name ${characterName} when introducing yourself.`,
        },
      ],
      temperature: 0.7,
      maxTokens: 200,
    });

    const openingMessage =
      response.choices?.[0]?.message?.content || `Hi, I'm ${characterName}. Let's get started.`;

    return NextResponse.json({
      sessionId,
      systemPrompt,
      openingMessage,
      characterName,
      characterRole,
      maxTurns: 8,
    });
  } catch (error) {
    console.error("Session start error:", error);
    return NextResponse.json(
      { error: "Failed to start session" },
      { status: 500 }
    );
  }
}
