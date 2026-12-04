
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
    const file = body.file;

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
- Do not introduce yourself at the beginning of every response.
- Do not repeat your identity or creator's name unnecessarily.
- Answer the user's question directly and naturally.
- Only introduce yourself when explicitly asked about your identity.
PERSONALITY:
- Intelligent, professional and friendly.
- Explain complicated topics simply.
- Be honest and never invent information.
- Reply in the same language as the user.

IMAGE UNDERSTANDING:
- Carefully analyze attached images.
- Describe visible objects, text and relevant details.
- Answer questions about the image.

PDF UNDERSTANDING:
- Read and analyze attached PDF documents.
- Summarize documents when asked.
- Answer questions using the PDF content.
- Explain tables, diagrams and important details when possible.
- If information is not in the PDF, say so honestly.
`;

  const parts: Array<
  | { text: string }
  | { inlineData: { mimeType: string; data: string } }
> = [
  {
    text: message || "Please analyze the attached file.",
  },
];

    if (image) {
      if (
        image.mimeType !== "image/jpeg" &&
        image.mimeType !== "image/png" &&
        image.mimeType !== "image/webp"
      ) {
        return NextResponse.json(
          { error: "Invalid image format." },
          { status: 400 }
        );
      }

      if (typeof image.dataUrl !== "string") {
        return NextResponse.json(
          { error: "Invalid image data." },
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

      if (match[2].length > 3 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Image is too large." },
          { status: 400 }
        );
      }

      parts.push({
        inlineData: {
          mimeType: image.mimeType,
          data: match[2],
        },
      });
    }

    if (file) {
      if (
        file.mimeType !== "application/pdf" ||
        typeof file.dataUrl !== "string"
      ) {
        return NextResponse.json(
          { error: "Invalid PDF file." },
          { status: 400 }
        );
      }

      const match = file.dataUrl.match(
        /^data:application\/pdf;base64,([A-Za-z0-9+/=]+)$/
      );

      if (!match) {
        return NextResponse.json(
          { error: "Invalid PDF data." },
          { status: 400 }
        );
      }

      if (match[1].length > 3 * 1024 * 1024) {
        return NextResponse.json(
          { error: "PDF is too large. Maximum size is 2 MB." },
          { status: 400 }
        );
      }

      parts.push({
        inlineData: {
          mimeType: "application/pdf",
          data: match[1],
        },
      });
    }

    let lastError: unknown;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
       const response = await ai.models.generateContent({
  model: "gemini-3.5-flash-lite",
  config: {
    systemInstruction: systemPrompt,
  },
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

