import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export async function POST(req) {
  try {
    const { audioBase64, mimeType } = await req.json();

    if (!audioBase64) {
      return NextResponse.json({ error: "Missing audio base64 data" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("GEMINI_API_KEY missing, using mock transcription fallback.");
      return NextResponse.json({ 
        transcription: "यह गली में बहुत कचरा फैला हुआ है और सफाई नहीं हुई है।", 
        translation: "There is a lot of garbage spread in this street and it has not been cleaned.",
        warning: "Mock response due to missing GEMINI_API_KEY" 
      });
    }

    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ 
        model: "gemini-2.5-flash",
        generationConfig: { responseMimeType: "application/json" }
      });

      const audioPart = {
        inlineData: {
          data: audioBase64,
          mimeType: mimeType || 'audio/webm'
        }
      };

      const prompt = `
        You are a Speech-to-Text transcriber and translator for the Jan Sampark app.
        Listen to the audio and perform the following operations:
        1. Transcribe the audio text exactly as spoken in its original language (which is likely Hindi or English).
        2. Translate it to English (if it was spoken in Hindi) or Hindi (if it was spoken in English).
        
        Respond with a JSON object.
        Required JSON fields:
        1. "transcription": The exact transcription of the audio.
        2. "translation": The English translation (if original is Hindi) or Hindi translation (if original is English).
      `;

      const result = await model.generateContent([prompt, audioPart]);
      const responseText = result.response.text();
      const aiData = JSON.parse(responseText);

      return NextResponse.json({
        transcription: aiData.transcription || "",
        translation: aiData.translation || ""
      });

    } catch (apiError) {
      console.error("Gemini voice transcription API call failed:", apiError.message);
      // Fallback: mock responses for Hindi/English speech demo so development remains functional
      return NextResponse.json({ 
        transcription: "गड्ढे बहुत बड़े हैं सड़क पर, गाड़ी चलाना मुश्किल हो गया है।", 
        translation: "The potholes are very big on the road, it has become difficult to drive.",
        error: apiError.message
      });
    }

  } catch (error) {
    console.error("Route error in transcribe-speech API:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
