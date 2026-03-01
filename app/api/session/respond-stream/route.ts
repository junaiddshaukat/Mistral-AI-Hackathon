import { NextRequest } from "next/server";
import { Mistral } from "@mistralai/mistralai";

const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

interface ConversationMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export async function POST(request: NextRequest) {
  try {
    const {
      systemPrompt,
      conversationHistory,
      userMessage,
      currentTurn,
      maxTurns,
    } = await request.json();

    if (!systemPrompt || !userMessage) {
      return new Response(
        JSON.stringify({ error: "System prompt and user message are required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const messages: ConversationMessage[] = [
      { role: "system", content: systemPrompt },
    ];

    if (conversationHistory?.length) {
      for (const msg of conversationHistory) {
        messages.push({ role: msg.role, content: msg.content });
      }
    }

    messages.push({ role: "user", content: userMessage });

    const isNearEnd = currentTurn >= maxTurns - 2;
    if (isNearEnd) {
      messages.push({
        role: "system",
        content:
          "The session is nearing its end. In your next 1-2 responses, naturally wrap up the conversation. Don't abruptly end it — transition smoothly.",
      });
    }

    const stream = await client.chat.stream({
      model: "mistral-large-latest",
      messages,
      temperature: 0.7,
      maxTokens: 300,
    });

    const isSessionComplete = currentTurn >= maxTurns;

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of stream) {
            const text = event.data.choices?.[0]?.delta?.content || "";
            if (text) {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ text, isSessionComplete })}\n\n`
                )
              );
            }
          }
          controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
          controller.close();
        } catch (err) {
          console.error("Stream error:", err);
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ error: "Stream failed" })}\n\n`
            )
          );
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Session respond-stream error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to generate response" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
