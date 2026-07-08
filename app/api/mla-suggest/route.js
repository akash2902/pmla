import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export async function POST(req) {
  try {
    const { title, description, category, ward } = await req.json();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        suggestion: `[Simulated Plan] Clean up the ${category || 'infrastructure'} blockage in ${ward || 'the ward'} immediately. Coordinate with local municipal officials. Estimate: 3-5 days.`
      });
    }

    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

      const prompt = `
        You are the Jan Sampark Legislative Advisor AI. An MLA (Legislator) needs a quick, actionable constituency development planning suggestion for this reported citizen complaint:
        Title: "${title}"
        Description: "${description}"
        Category: "${category}"
        Location/Ward: "${ward}"

        Write a short, crisp 2-sentence actionable suggestion in English (max 40 words) that outlines the department to contact and a realistic resolution timeframe. Keep it highly professional and practical.
      `;

      const result = await model.generateContent(prompt);
      const suggestion = result.response.text().trim();

      return NextResponse.json({ suggestion });
    } catch (apiError) {
      console.error("Gemini suggestion API failed:", apiError.message);
      return NextResponse.json({
        suggestion: `[Fallback Plan] Contact Ward Inspector to survey ${ward || 'the site'} and mobilize cleanup/repair crew within 48 hours.`
      });
    }
  } catch (error) {
    console.error("Route error in mla-suggest API:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
