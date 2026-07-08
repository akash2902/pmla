import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Local keyword mapping fallback in case Gemini API is blocked or has no credits
function getLocalClassification(text) {
  let category = "Safety";
  const lower = text.toLowerCase();
  
  if (lower.includes("light") || lower.includes("wire") || lower.includes("transformer") || lower.includes("power") || lower.includes("bijli") || lower.includes("khamha")) {
    category = "Electricity";
  } else if (lower.includes("water") || lower.includes("pipe") || lower.includes("leak") || lower.includes("jal") || lower.includes("pani") || lower.includes("paani")) {
    category = "Water";
  } else if (lower.includes("road") || lower.includes("pothole") || lower.includes("path") || lower.includes("sadak") || lower.includes("gaddha")) {
    category = "Roads";
  } else if (lower.includes("drain") || lower.includes("sewer") || lower.includes("overflow") || lower.includes("gutter") || lower.includes("nala") || lower.includes("naali")) {
    category = "Drainage";
  } else if (lower.includes("garbage") || lower.includes("waste") || lower.includes("trash") || lower.includes("dump") || lower.includes("kachra") || lower.includes("gandagi")) {
    category = "Garbage";
  }

  // Check urgent/danger keywords
  const dangerKeywords = ["fire", "accident", "flood", "cylinder", "blast", "short circuit", "collapse", "current", "wire fall", "aag", "hadsa", "baadh", "current laga"];
  const isDanger = dangerKeywords.some(kw => lower.includes(kw));

  // Determine a title (first 4 words)
  const words = text.split(/\s+/).filter(Boolean);
  const title = words.slice(0, 5).join(" ") + (words.length > 5 ? "..." : "");

  return {
    category,
    title: title || "New Public Request",
    isDanger,
    isSpam: false,
    reason: "Local matching classification"
  };
}

export async function POST(req) {
  try {
    const { title, description } = await req.json();
    const fullText = `${title || ''} ${description || ''}`.trim();

    if (!fullText) {
      return NextResponse.json({ error: "Text content is empty" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("GEMINI_API_KEY is missing, using local classification fallback.");
      return NextResponse.json(getLocalClassification(fullText));
    }

    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      // Using gemini-2.5-flash as it's the primary supported model
      const model = genAI.getGenerativeModel({ 
        model: "gemini-2.5-flash",
        generationConfig: { responseMimeType: "application/json" }
      });

      const prompt = `
        You are the Jan Sampark AI classifier. Analyze the following civic complaint text and respond with a JSON object.
        Complaint Text: "${fullText}"

        Required JSON response fields:
        1. "category": Choose exactly one from ["Electricity", "Water", "Roads", "Drainage", "Garbage", "Safety"].
        2. "title": A concise, crisp English title describing the problem (maximum 5 words).
        3. "translatedDescription": If the original text is in Hindi, translate it to English. If already in English, return it as-is.
        4. "isDanger": Boolean (true if the text indicates an immediate high-urgency danger like active electrical fire, collapsing structure, severe flooding, cylinder blast, major accidents).
        5. "isSpam": Boolean (true if the text is commercial spam, gibberish, personal abuse, political propaganda, or completely unrelated to neighborhood civic issues).
        6. "reason": Brief 1-sentence reason for your classification.
      `;

      const result = await model.generateContent(prompt);
      const responseText = result.response.text();
      const aiData = JSON.parse(responseText);

      return NextResponse.json({
        category: aiData.category || "Safety",
        title: aiData.title || "Public Complaint",
        translatedDescription: aiData.translatedDescription || description,
        isDanger: !!aiData.isDanger,
        isSpam: !!aiData.isSpam,
        reason: aiData.reason || "Gemini classifier parsed successfully."
      });

    } catch (apiError) {
      console.error("Gemini text classification API call failed:", apiError.message);
      // Fallback gracefully to local keywords so the UI does not crash or hang
      return NextResponse.json(getLocalClassification(fullText));
    }

  } catch (error) {
    console.error("Route error in classify-text API:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
