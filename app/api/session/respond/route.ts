import { NextRequest, NextResponse } from "next/server";
import { Mistral } from "@mistralai/mistralai";

const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

interface ConversationMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export async function POST(request: NextRequest) {
  try {
    const { systemPrompt, conversationHistory, userMessage, currentTurn, maxTurns } =
      await request.json();

    if (!systemPrompt || !userMessage) {
      return NextResponse.json(
        { error: "System prompt and user message are required" },
        { status: 400 }
      );
    }

    // Build the messages array for Mistral
    const messages: ConversationMessage[] = [
      { role: "system", content: systemPrompt },
    ];

    // Add conversation history
    if (conversationHistory && conversationHistory.length > 0) {
      for (const msg of conversationHistory) {
        messages.push({
          role: msg.role,
          content: msg.content,
        });
      }
    }

    // Add the new user message
    messages.push({ role: "user", content: userMessage });

    // If we're near the end, tell the AI to wrap up
    const isNearEnd = currentTurn >= maxTurns - 2;
    if (isNearEnd) {
      messages.push({
        role: "system",
        content:
          "The session is nearing its end. In your next 1-2 responses, naturally wrap up the conversation. Don't abruptly end it — transition smoothly.",
      });
    }

    const response = await client.chat.complete({
      model: "mistral-large-latest",
      messages,
      temperature: 0.7,
      maxTokens: 400,
    });

    const aiResponse =
      response.choices?.[0]?.message?.content ||
      "I see. Can you elaborate on that?";

    const isSessionComplete = currentTurn >= maxTurns;

    return NextResponse.json({
      aiResponse,
      turnNumber: currentTurn + 1,
      isSessionComplete,
    });
  } catch (error) {
    console.error("Session respond error:", error);
    return NextResponse.json(
      { error: "Failed to generate response" },
      { status: 500 }
    );
  }
}
