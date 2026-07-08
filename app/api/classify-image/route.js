import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export async function POST(req) {
  try {
    const { imageBase64, mimeType, category } = await req.json();

    if (!imageBase64) {
      return NextResponse.json({ error: "Missing image base64 data" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("GEMINI_API_KEY missing, bypassing image validation fallback.");
      return NextResponse.json({ valid: true, reason: "Bypassed validation due to missing credentials" });
    }

    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ 
        model: "gemini-2.5-flash",
        generationConfig: { responseMimeType: "application/json" }
      });

      const imagePart = {
        inlineData: {
          data: imageBase64,
          mimeType: mimeType || 'image/jpeg'
        }
      };

      const prompt = `
        Analyze this image uploaded for a civic complaint in the category "${category || 'General'}".
        You need to determine if the image is a valid depiction of a public issue, broken infrastructure, or community problem matching this category (or a general public complaint context).

        Respond with a JSON object.
        Required JSON fields:
        1. "valid": Boolean. (False if the image is a selfie, a scanned document/aadhar/paper, a blank screen, a random screenshot of a phone/app, personal photo, or pure spam/abuse. True if it depicts a real street, road, wires, trash, water pipe, sewer, or general local environment related to a complaint).
        2. "reason": A short 1-sentence explanation of why it is valid or invalid.
      `;

      const result = await model.generateContent([prompt, imagePart]);
      const responseText = result.response.text();
      const aiData = JSON.parse(responseText);

      return NextResponse.json({
        valid: aiData.valid !== false,
        reason: aiData.reason || "Gemini vision validation complete."
      });

    } catch (apiError) {
      console.error("Gemini image classification API call failed:", apiError.message);
      // Fallback: assume image is valid so we don't block user reports if API limits are hit
      return NextResponse.json({ valid: true, reason: "Local fallback bypass due to API failure" });
    }

  } catch (error) {
    console.error("Route error in classify-image API:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
