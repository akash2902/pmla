import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Common offensive slurs and vulgar words in Hindi/English (local filter to save tokens)
const BLOCKED_KEYWORDS_REGEX = /\b(abuses|slurs|bastard|idiot|fool|spam|scam|fraud|fuck|shit|asshole|chutiya|harami|bhosdike|saala|kamina|gandu|randi|saale|gadha|bewakoof)\b/i;

function runLocalModeration(text) {
  // Simple check for political spam or promotional links
  const lower = text.toLowerCase();
  const hasLinks = /https?:\/\/[^\s]+/g.test(lower);
  const isSpamText = lower.includes("earn money") || lower.includes("work from home") || lower.includes("subscribe to my channel");
  
  if (BLOCKED_KEYWORDS_REGEX.test(text) || hasLinks || isSpamText) {
    return { flagged: true, reason: "Local filter match for offensive language or spam links." };
  }
  return { flagged: false };
}

export async function POST(req) {
  try {
    const { text, issueTitle } = await req.json();
    
    if (!text || !text.trim()) {
      return NextResponse.json({ error: "Text content is empty" }, { status: 400 });
    }

    // 1. Run quick local check
    const localCheck = runLocalModeration(text);
    if (localCheck.flagged) {
      // If it's a simple local match, check with Gemini for context verification (avoid false positives)
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        // Fallback: If no API key, block immediately based on local filter
        return NextResponse.json({ clean: false, reason: localCheck.reason });
      }

      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ 
          model: "gemini-2.5-flash",
          generationConfig: { responseMimeType: "application/json" }
        });

        const prompt = `
          You are the Jan Sampark community safety moderator. Analyze this comment in the context of the civic issue: "${issueTitle || 'Civic Issue'}".
          Comment Text: "${text}"

          Rules:
          - If the comment contains severe abuse, toxic slurs, personal threats, commercial spam, or political hate speech, set "clean" to false.
          - If the word is used in a harmless descriptive context (e.g. "saala" used as slang or describing dirty conditions like "dirty place" or "water is full of shit"), and it is not abusive to anyone, set "clean" to true.
          
          Respond ONLY with this JSON structure:
          {
            "clean": boolean,
            "reason": "1-sentence explanation"
          }
        `;

        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        const aiData = JSON.parse(responseText);

        return NextResponse.json({
          clean: !!aiData.clean,
          reason: aiData.reason || "AI moderation review completed."
        });

      } catch (apiError) {
        console.error("Gemini API moderation check failed:", apiError.message);
        // Fallback to blocking since local match triggered
        return NextResponse.json({ clean: false, reason: "Local safety filter block (abusive content)." });
      }
    }

    // If local check is completely clean, save tokens and pass instantly
    return NextResponse.json({ clean: true, reason: "Local filter passed cleanly." });

  } catch (error) {
    console.error("Route error in moderate-comment API:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
