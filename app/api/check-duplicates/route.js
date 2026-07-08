import { NextResponse } from 'next/server';
import { adminDb } from '../../../lib/firebase/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

function getDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radius of the earth in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

export async function POST(req) {
  try {
    const { lat, lng, description, category, constituencyId } = await req.json();

    if (!lat || !lng || !description) {
      return NextResponse.json({ error: "Missing required parameters (lat, lng, description)" }, { status: 400 });
    }

    if (!adminDb) {
      console.warn("adminDb is not initialized. Skipping duplicate checking.");
      return NextResponse.json({ isDuplicate: false, duplicates: [] });
    }

    // 1. Fetch all issues in the same constituency from Firestore (or limit to a small count)
    const issuesRef = adminDb.collection('issues');
    let snapshot;
    if (constituencyId) {
      snapshot = await issuesRef.where('constituency_id', '==', constituencyId).get();
    } else {
      snapshot = await issuesRef.get();
    }

    const nearbyIssues = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      if (data.status === "Solved") return; // Skip closed/solved issues

      const dist = getDistanceKm(lat, lng, data.lat, data.lng);
      // Limit to 300 meters for potential duplicates
      if (dist <= 0.3) {
        nearbyIssues.push({
          id: doc.id,
          ...data,
          distanceMeters: Math.round(dist * 1000)
        });
      }
    });

    if (nearbyIssues.length === 0) {
      return NextResponse.json({ isDuplicate: false, duplicates: [] });
    }

    // 2. Run Gemini similarity check if key is available
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("GEMINI_API_KEY is missing. Using local keyword overlap duplicate detection.");
      // Fallback: check if same category and simple text similarity
      const matches = nearbyIssues.filter(issue => {
        const catMatch = issue.category === category;
        const words = description.toLowerCase().split(/\s+/);
        const issueWords = (issue.title + " " + issue.description).toLowerCase().split(/\s+/);
        const overlap = words.filter(w => w.length > 3 && issueWords.includes(w));
        return catMatch && overlap.length >= 2;
      });

      return NextResponse.json({
        isDuplicate: matches.length > 0,
        duplicates: matches.map(m => ({
          id: m.id,
          title: m.title,
          description: m.description,
          image: m.image,
          distanceMeters: m.distanceMeters,
          upvotes: m.upvotes
        }))
      });
    }

    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ 
        model: "gemini-2.5-flash",
        generationConfig: { responseMimeType: "application/json" }
      });

      // Prepare list for AI review
      const candidates = nearbyIssues.map(issue => ({
        id: issue.id,
        title: issue.title,
        description: issue.description,
        category: issue.category
      }));

      const prompt = `
        You are a duplicate civic complaint detector for the Jan Sampark app.
        Compare this new complaint with the existing nearby complaints list.

        New Complaint description: "${description}"
        New Complaint category: "${category || 'General'}"

        Existing nearby complaints:
        ${JSON.stringify(candidates, null, 2)}

        Determine if the new complaint is reporting the exact same physical issue or event as one of the existing ones.
        For example:
        - Two complaints about a "large pothole outside building 3 Sector 4" are duplicates.
        - A complaint about a "broken street light" and "overflowing garbage" at the same spot are NOT duplicates.
        - Two complaints about "street light not working near Metro Pillar 120" are duplicates.

        Respond with a JSON object.
        Required JSON fields:
        1. "isDuplicate": Boolean.
        2. "duplicateId": String (the ID of the matching duplicate issue, or null if none match).
        3. "confidence": Number (float between 0 and 1 indicating certainty).
        4. "reason": A short 1-sentence reason for matching.
      `;

      const result = await model.generateContent(prompt);
      const responseText = result.response.text();
      const aiData = JSON.parse(responseText);

      if (aiData.isDuplicate && aiData.duplicateId) {
        const matched = nearbyIssues.find(i => i.id === aiData.duplicateId);
        if (matched) {
          return NextResponse.json({
            isDuplicate: true,
            duplicates: [{
              id: matched.id,
              title: matched.title,
              description: matched.description,
              image: matched.image,
              distanceMeters: matched.distanceMeters,
              upvotes: matched.upvotes,
              confidence: aiData.confidence || 0.8,
              reason: aiData.reason || "Matched by Gemini AI"
            }]
          });
        }
      }

      return NextResponse.json({ isDuplicate: false, duplicates: [] });

    } catch (apiError) {
      console.error("Gemini duplicate checking failed:", apiError.message);
      return NextResponse.json({ isDuplicate: false, duplicates: [] });
    }

  } catch (error) {
    console.error("Route error in check-duplicates API:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
