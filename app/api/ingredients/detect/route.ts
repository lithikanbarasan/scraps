import { GoogleGenAI, Type, Schema } from "@google/genai";
import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/supabase/requestUser";

// Schema including estimated unit price
const responseSchema: Schema = {
  type: Type.ARRAY,
  description: "List of grocery items with counts and average USD cost estimates",
  items: {
    type: Type.OBJECT,
    properties: {
      name: {
        type: Type.STRING,
        description: "Common English name of the ingredient (e.g., Apple, Onion, Tomato)",
      },
      count: {
        type: Type.INTEGER,
        description: "Exact visual count of this specific item in the photo",
      },
      estimatedUnitPrice: {
        type: Type.NUMBER,
        description: "Estimated average USD cost for a single unit of this item (e.g., 0.50 for an apple, 1.25 for a tomato)",
      },
    },
    required: ["name", "count", "estimatedUnitPrice"],
  },
};

// gemini-2.5-flash was retired on 2026-12-01; Google now routes it to gemini-3.5-flash-lite.
// Override with GEMINI_MODEL in the environment (e.g. gemini-3.8-flash) without a code change.
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

// Both apps shrink photos to ~0.2–0.4 MB of base64; anything far larger is not a normal scan.
const MAX_BASE64_CHARS = 4_000_000;

export async function POST(req: Request) {
  try {
    // Scans cost Gemini quota, so only signed-in users may run them.
    const user = await getRequestUser(req);
    if (!user) {
      return NextResponse.json(
        { error: "Sign in to scan groceries. You can still add items manually." },
        { status: 401 }
      );
    }

    const declaredLength = Number(req.headers.get("content-length") ?? 0);
    if (declaredLength > MAX_BASE64_CHARS + 1_000) {
      return NextResponse.json({ error: "That photo is too large. Please try a smaller one." }, { status: 413 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("GEMINI_API_KEY environment variable is not configured");
      return NextResponse.json({ error: "Scanning is unavailable right now." }, { status: 500 });
    }

    const body = await req.json();
    const { imageBase64 } = body;

    if (!imageBase64 || typeof imageBase64 !== "string") {
      return NextResponse.json(
        { error: "Image data (imageBase64) is required" },
        { status: 400 }
      );
    }
    if (imageBase64.length > MAX_BASE64_CHARS) {
      return NextResponse.json({ error: "That photo is too large. Please try a smaller one." }, { status: 413 });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: cleanBase64,
          },
        },
        "Identify all distinct food items, raw produce, and grocery items visible in this photo. For each item type, count how many distinct instances are in the image, and provide a realistic estimated unit price in USD based on average US grocery prices.",
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
      },
    });

    const text = response.text;
    if (!text) {
      return NextResponse.json({ ingredients: [], labels: [] });
    }

    const detected = JSON.parse(text) as Array<{
      name: string;
      count: number;
      estimatedUnitPrice: number;
    }>;

    // Calculate total estimated value (count * unit price)
    const ingredients = detected.map((item) => {
      const count = item.count || 1;
      const unitPrice = item.estimatedUnitPrice || 0.5;
      return {
        name: item.name,
        count: count,
        estimatedValue: Number((count * unitPrice).toFixed(2)),
        confidence: 0.95,
      };
    });

    return NextResponse.json({
      ingredients,
      labels: ingredients.map((i) => i.name),
      detector: GEMINI_MODEL,
    });
  } catch (err: unknown) {
    // Log the details for debugging, but don't send internal error text to users.
    console.error("Gemini vision detection failed:", err);
    return NextResponse.json(
      { error: "Scan failed. Please try again in a moment." },
      { status: 500 }
    );
  }
}