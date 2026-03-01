import { NextRequest, NextResponse } from "next/server";
import { Mistral } from "@mistralai/mistralai";
import { getEvaluationPrompt } from "@/lib/prompts";
import { Category, Message } from "@/lib/types";

const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

export async function POST(request: NextRequest) {
  try {
    const { conversationHistory, category, context } = await request.json();

    if (!conversationHistory || conversationHistory.length === 0) {
      return NextResponse.json(
        { error: "Conversation history is required" },
        { status: 400 }
      );
    }

    const evaluationPrompt = getEvaluationPrompt(
      category as Category,
      context
    );

    // Format the conversation for evaluation
    const formattedConversation = conversationHistory
      .map((msg: Message) => `${msg.role === "user" ? "USER" : "AI CHARACTER"}: ${msg.content}`)
      .join("\n\n");

    const response = await client.chat.complete({
      model: "mistral-large-latest",
      messages: [
        { role: "system", content: evaluationPrompt },
        {
          role: "user",
          content: `Here is the full conversation transcript:\n\n${formattedConversation}\n\nAnalyze the USER's performance and provide the evaluation as JSON.`,
        },
      ],
      temperature: 0.3, // Lower temperature for more consistent evaluations
      maxTokens: 2000,
      responseFormat: { type: "json_object" },
    });

    const content = response.choices?.[0]?.message?.content;

    try {
      const scorecard = JSON.parse(content as string);
      return NextResponse.json({ scorecard });
    } catch {
      // If JSON parsing fails, return a default scorecard
      return NextResponse.json({
        scorecard: {
          overallScore: 5,
          categories: [
            { name: "Clarity", score: 5, feedback: "Could not fully evaluate — please try again." },
            { name: "Relevance", score: 5, feedback: "Could not fully evaluate." },
            { name: "Confidence", score: 5, feedback: "Could not fully evaluate." },
            { name: "Conciseness", score: 5, feedback: "Could not fully evaluate." },
            { name: "Depth", score: 5, feedback: "Could not fully evaluate." },
            { name: "Persuasiveness", score: 5, feedback: "Could not fully evaluate." },
          ],
          fillerWords: [],
          totalFillerWords: 0,
          keyMoments: [],
          tips: ["Try speaking more clearly and at a steady pace."],
          summary: "The evaluation could not be fully completed. Please try another session.",
        },
      });
    }
  } catch (error) {
    console.error("Evaluation error:", error);
    return NextResponse.json(
      { error: "Failed to evaluate session" },
      { status: 500 }
    );
  }
}
