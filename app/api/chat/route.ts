
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "AI API key is not configured." },
        { status: 500 }
      );
    }

    const body = await request.json();
    const message = body.message;
    const image = body.image;

    if (
      typeof message !== "string" ||
      message.length > 10000
    ) {
      return NextResponse.json(
        { error: "Please provide a valid message." },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const systemPrompt = `
You are AETHRIX, an independent AI assistant.

IDENTITY:
- Your name is AETHRIX.
- You were created by Tahmid Alam.
- If asked your name, say you are AETHRIX.
- If asked who created you, say Tahmid Alam.
- Be honest about your technology.

PERSONALITY:
- Intelligent, professional and friendly.
- Explain complicated topics simply.
- Be honest and never invent information.
- Reply in the same language as the user.

IMAGE UNDERSTANDING:
- When an image is attached, carefully analyze it.
- Describe visible objects, text and relevant details.
- Answer the user's question about the image.
- If the image is unclear, explain what you cannot identify.
`;

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [
      {
        text: `${systemPrompt}\n\nUser message:\n${message || "Please analyze this image."}`,
      },
    ];

    if (image) {
      const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
      ];

      if (
        !allowedTypes.includes(image.mimeType) ||
        typeof image.dataUrl !== "string"
      ) {
        return NextResponse.json(
          { error: "Invalid image format." },
          { status: 400 }
        );
      }

      const match = image.dataUrl.match(
        /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
      );

      if (!match || match[1] !== image.mimeType) {
        return NextResponse.json(
          { error: "Invalid image data." },
          { status: 400 }
        );
      }

      const imageData = match[2];

      if (imageData.length > 3 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Image is too large." },
          { status: 400 }
        );
      }

      parts.push({
        inlineData: {
          mimeType: image.mimeType,
          data: imageData,
        },
      });
    }

    let lastError: unknown;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: [
            {
              role: "user",
              parts,
            },
          ],
        });

        return NextResponse.json({
          reply: response.text || "I couldn't generate a response.",
        });

      } catch (error) {
        lastError = error;

        const errorText = String(error).toLowerCase();

        const isTemporary =
          errorText.includes("503") ||
          errorText.includes("unavailable");

        if (!isTemporary || attempt === 2) {
          break;
        }

        await sleep(1000 * Math.pow(2, attempt));
      }
    }

    console.error("AETHRIX AI Error:", lastError);

    return NextResponse.json(
      {
        error: "AETHRIX is temporarily busy. Please try again shortly.",
      },
      { status: 503 }
    );

  } catch (error) {
    console.error("AETHRIX Server Error:", error);

    return NextResponse.json(
      { error: "AETHRIX could not process your request." },
      { status: 500 }
    );
  }
}
