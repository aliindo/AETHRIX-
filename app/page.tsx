
"use client";

import { useEffect, useRef, useState } from "react";
import pptxgen from "pptxgenjs";

type Message = {
  id: number;
  text: string;
  role: "user" | "assistant";
  imageDataUrl?: string;
  fileName?: string;
};

type Conversation = {
  id: string;
  title: string;
  messages: Message[];
};

type SelectedImage = {
  mimeType: string;
  dataUrl: string;
};

type SelectedFile = {
  name: string;
  mimeType: string;
  dataUrl: string;
};

type PresentationSlide = {
  title: string;
  subtitle: string;
  bullets: string[];
  visualTitle: string;
  visualItems: string[];
  takeaway: string;
  sources: string[];
};

type PresentationData = {
  title: string;
  subtitle: string;
  slides: PresentationSlide[];
};

const tools = [
  { icon: "✧", name: "Image Creator", desc: "Create images with AI" },
  { icon: "▤", name: "Presentation Studio", desc: "Create academic presentations" },
  { icon: "</>", name: "Coding Studio", desc: "Build and debug code" },
  { icon: "▧", name: "Document Lab", desc: "Work with PDF documents" },
];

const MAX_FILE_SIZE = 2 * 1024 * 1024;

// Use an account number approved by your parent/guardian.
// Do not publish your own personal phone number.
const NAGAD_NUMBER = "01738381585";

const COLORS = {
  navy: "142D4E",
  blue: "3478B8",
  pale: "EAF1F8",
  ink: "243449",
  muted: "718096",
  white: "FFFFFF",
  gold: "C59A5B",
};

export default function Home() {
  const [activeTool, setActiveTool] = useState("Assistant");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [message, setMessage] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [showDonation, setShowDonation] = useState(false);

  const [selectedImage, setSelectedImage] =
    useState<SelectedImage | null>(null);

  const [selectedFile, setSelectedFile] =
    useState<SelectedFile | null>(null);

  const [documentQuestion, setDocumentQuestion] = useState("");
  const [documentLoading, setDocumentLoading] = useState(false);
  const [documentReply, setDocumentReply] = useState("");

  const [presentationTopic, setPresentationTopic] = useState("");
  const [presentationSlides, setPresentationSlides] = useState("8");
  const [presentationLoading, setPresentationLoading] = useState(false);
  const [presentationError, setPresentationError] = useState("");
  const [presentationData, setPresentationData] =
    useState<PresentationData | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("aethrix-conversations");

      if (saved) {
        const parsed = JSON.parse(saved) as Conversation[];

        if (Array.isArray(parsed) && parsed.length > 0) {
          setConversations(parsed);
          setActiveId(parsed[0].id);
          setLoaded(true);
          return;
        }
      }
    } catch {
      console.error("Could not load conversations.");
    }

    const firstChat: Conversation = {
      id: crypto.randomUUID(),
      title: "New conversation",
      messages: [],
    };

    setConversations([firstChat]);
    setActiveId(firstChat.id);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;

    try {
      localStorage.setItem(
        "aethrix-conversations",
        JSON.stringify(conversations)
      );
    } catch {
      console.error("Conversation storage is full.");
    }
  }, [conversations, loaded]);

  const activeChat = conversations.find(
    (chat) => chat.id === activeId
  );

  function createNewChat() {
    if (isLoading) return;

    const newChat: Conversation = {
      id: crypto.randomUUID(),
      title: "New conversation",
      messages: [],
    };

    setConversations((previous) => [newChat, ...previous]);
    setActiveId(newChat.id);
    setActiveTool("Assistant");
    setMessage("");
    setSelectedImage(null);
    setSelectedFile(null);
  }

  function deleteChat(id: string) {
    if (isLoading) return;

    const remaining = conversations.filter(
      (chat) => chat.id !== id
    );

    if (remaining.length === 0) {
      const newChat: Conversation = {
        id: crypto.randomUUID(),
        title: "New conversation",
        messages: [],
      };

      setConversations([newChat]);
      setActiveId(newChat.id);
      return;
    }

    setConversations(remaining);

    if (activeId === id) {
      setActiveId(remaining[0].id);
      setMessage("");
      setSelectedImage(null);
      setSelectedFile(null);
    }
  }

  function readFileAsDataURL(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          reject(new Error("Could not read file."));
        }
      };

      reader.onerror = () => reject(new Error("File reading failed."));
      reader.readAsDataURL(file);
    });
  }

  async function handleImageUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      alert("Please select a JPG, PNG or WEBP image.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      alert("Image must be smaller than 2 MB.");
      return;
    }

    try {
      const dataUrl = await readFileAsDataURL(file);

      setSelectedImage({
        mimeType: file.type,
        dataUrl,
      });
    } catch {
      alert("Could not read the image.");
    }
  }

  async function handleFileUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";

    if (!file) return;

    if (file.type !== "application/pdf") {
      alert("Please select a PDF file.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      alert("PDF must be smaller than 2 MB.");
      return;
    }

    try {
      const dataUrl = await readFileAsDataURL(file);

      setSelectedFile({
        name: file.name,
        mimeType: file.type,
        dataUrl,
      });
    } catch {
      alert("Could not read the PDF.");
    }
  }

  async function sendMessage() {
    const text = message.trim();

    if (
      (!text && !selectedImage && !selectedFile) ||
      !activeId ||
      isLoading
    ) {
      return;
    }

    const chatId = activeId;
    const imageToSend = selectedImage;
    const fileToSend = selectedFile;

    const userMessage: Message = {
      id: Date.now(),
      text,
      role: "user",
      imageDataUrl: imageToSend?.dataUrl,
      fileName: fileToSend?.name,
    };

    setConversations((previous) =>
      previous.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              title:
                chat.messages.length === 0
                  ? text.slice(0, 30) || "Attachment"
                  : chat.title,
              messages: [...chat.messages, userMessage],
            }
          : chat
      )
    );

    setMessage("");
    setSelectedImage(null);
    setSelectedFile(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: text,
          image: imageToSend
            ? {
                mimeType: imageToSend.mimeType,
                dataUrl: imageToSend.dataUrl,
              }
            : null,
          file: fileToSend
            ? {
                name: fileToSend.name,
                mimeType: fileToSend.mimeType,
                dataUrl: fileToSend.dataUrl,
              }
            : null,
          history: (activeChat?.messages ?? []).map((item) => ({
            role: item.role,
            text: item.text,
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "AI request failed.");
      }

      setConversations((previous) =>
        previous.map((chat) =>
          chat.id === chatId
            ? {
                ...chat,
                messages: [
                  ...chat.messages,
                  {
                    id: Date.now() + 1,
                    text: data.reply,
                    role: "assistant",
                  },
                ],
              }
            : chat
        )
      );
    } catch (error) {
      setConversations((previous) =>
        previous.map((chat) =>
          chat.id === chatId
            ? {
                ...chat,
                messages: [
                  ...chat.messages,
                  {
                    id: Date.now() + 2,
                    text:
                      error instanceof Error
                        ? error.message
                        : "AI connection failed.",
                    role: "assistant",
                  },
                ],
              }
            : chat
        )
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function generatePresentation() {
    if (!presentationTopic.trim() || presentationLoading) return;

    setPresentationLoading(true);
    setPresentationError("");
    setPresentationData(null);

    const slideCount = Number(presentationSlides);

    const prompt = `
You are an expert academic researcher and professional presentation designer.

Create a detailed university-level presentation.

TOPIC: ${presentationTopic.trim()}
NUMBER OF CONTENT SLIDES: ${slideCount}

AUDIENCE:
University students and academic teachers.

CONTENT REQUIREMENTS:
- Use clear, informative university-level academic language.
- Each slide must contain 3 to 5 meaningful bullet points.
- Each bullet should explain a complete idea, not just a short phrase.
- Give useful examples and practical explanations.
- Include Bangladesh-specific context whenever relevant.
- Avoid repeating the same information.
- Explain important terms and concepts.
- Build a logical flow from introduction to conclusion.
- Include challenges, causes, impacts and solutions where relevant.
- The final slide must contain meaningful conclusions.
- Never invent statistics, research findings or references.
- Do not make unsupported claims.

VISUAL REQUIREMENTS:
Every slide must have a visual concept that can be recreated using PowerPoint shapes.

For every slide, provide:
- visualTitle: title of the diagram or visual.
- visualItems: 3 to 5 short labels for diagram elements.
- takeaway: one important sentence to remember.

SOURCES:
- Include reliable source names or URLs only when you know them.
- Never invent a source.
- If no reliable source is known, return an empty array.

Return ONLY valid JSON. No markdown fences.

Exact structure:
{
  "title": "Presentation title",
  "subtitle": "Short presentation subtitle",
  "slides": [
    {
      "title": "Slide heading",
      "subtitle": "Short explanation",
      "bullets": [
        "Detailed academic explanation",
        "Detailed academic explanation",
        "Detailed academic explanation"
      ],
      "visualTitle": "Visual heading",
      "visualItems": [
        "First stage",
        "Second stage",
        "Third stage"
      ],
      "takeaway": "Important takeaway",
      "sources": []
    }
  ]
}

Return exactly ${slideCount} content slides.
`;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: prompt,
          image: null,
          file: null,
          history: [],
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Presentation generation failed.");
      }

      const rawReply = String(data.reply || "");
      const firstBrace = rawReply.indexOf("{");
      const lastBrace = rawReply.lastIndexOf("}");

      if (firstBrace === -1 || lastBrace === -1) {
        throw new Error(
          "AI returned an invalid presentation format. Please try again."
        );
      }

      const parsed = JSON.parse(
        rawReply.slice(firstBrace, lastBrace + 1)
      );

      if (!parsed.title || !Array.isArray(parsed.slides)) {
        throw new Error("The generated presentation is incomplete.");
      }

      const cleanedSlides: PresentationSlide[] = parsed.slides.map(
        (slide: Record<string, unknown>) => ({
          title: String(slide.title || "Untitled slide"),
          subtitle: String(slide.subtitle || ""),
          bullets: Array.isArray(slide.bullets)
            ? slide.bullets.map((item: unknown) => String(item))
            : [],
          visualTitle: String(slide.visualTitle || "Key concepts"),
          visualItems: Array.isArray(slide.visualItems)
            ? slide.visualItems.map((item: unknown) => String(item))
            : [],
          takeaway: String(slide.takeaway || ""),
          sources: Array.isArray(slide.sources)
            ? slide.sources.map((item: unknown) => String(item))
            : [],
        })
      );

      if (cleanedSlides.length === 0) {
        throw new Error("No slides were generated.");
      }

      setPresentationData({
        title: String(parsed.title),
        subtitle: String(parsed.subtitle || ""),
        slides: cleanedSlides,
      });
    } catch (error) {
      setPresentationError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setPresentationLoading(false);
    }
  }

  async function exportPresentation() {
    if (!presentationData) return;

    try {
      const pptx = new pptxgen();

      pptx.layout = "LAYOUT_WIDE";
      pptx.author = "AETHRIX";
      pptx.subject = presentationData.title;
      pptx.title = presentationData.title;
      pptx.company = "AETHRIX";

      pptx.theme = {
        headFontFace: "Aptos Display",
        bodyFontFace: "Aptos",
      };

      const navy = COLORS.navy;
      const blue = COLORS.blue;
      const pale = COLORS.pale;
      const ink = COLORS.ink;
      const muted = COLORS.muted;
      const white = COLORS.white;
      const gold = COLORS.gold;

      const cover = pptx.addSlide();
      cover.background = { color: "F7F9FC" };

      cover.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 4.15,
        h: 7.5,
        line: { color: navy, transparency: 100 },
        fill: { color: navy },
      });

      cover.addShape(pptx.ShapeType.rect, {
        x: 0.65,
        y: 0.8,
        w: 0.7,
        h: 0.07,
        line: { color: gold, transparency: 100 },
        fill: { color: gold },
      });

      cover.addText("AETHRIX", {
        x: 0.65,
        y: 1.05,
        w: 3,
        h: 0.5,
        fontFace: "Aptos Display",
        fontSize: 21,
        bold: true,
        charSpacing: 3,
        color: white,
      });

      cover.addText("ACADEMIC\nPRESENTATION", {
        x: 0.65,
        y: 2.2,
        w: 3.1,
        h: 1.5,
        fontFace: "Aptos Display",
        fontSize: 25,
        bold: true,
        color: white,
        valign: "middle",
        fit: "shrink",
      });

      cover.addText("KNOWLEDGE  /  RESEARCH  /  IDEAS", {
        x: 0.65,
        y: 6.45,
        w: 3.2,
        h: 0.3,
        fontSize: 9,
        bold: true,
        charSpacing: 1,
        color: "B8C9DB",
      });

      cover.addText(presentationData.title, {
        x: 4.9,
        y: 2.0,
        w: 7.5,
        h: 1.8,
        fontFace: "Aptos Display",
        fontSize: 31,
        bold: true,
        color: navy,
        valign: "middle",
        fit: "shrink",
        margin: 0,
      });

      cover.addShape(pptx.ShapeType.rect, {
        x: 4.95,
        y: 4.05,
        w: 1.15,
        h: 0.07,
        line: { color: blue, transparency: 100 },
        fill: { color: blue },
      });

      cover.addText(
        presentationData.subtitle || "An academic exploration",
        {
          x: 4.95,
          y: 4.45,
          w: 7,
          h: 0.9,
          fontSize: 17,
          color: muted,
          valign: "top",
          fit: "shrink",
        }
      );

      cover.addText("PREPARED WITH AETHRIX PRESENTATION STUDIO", {
        x: 4.95,
        y: 6.65,
        w: 7,
        h: 0.25,
        fontSize: 9,
        bold: true,
        charSpacing: 1,
        color: muted,
      });

      presentationData.slides.forEach((item, index) => {
        const slide = pptx.addSlide();
        slide.background = { color: "F7F9FC" };

        slide.addShape(pptx.ShapeType.rect, {
          x: 0,
          y: 0,
          w: 13.333,
          h: 0.13,
          line: { color: navy, transparency: 100 },
          fill: { color: navy },
        });

        slide.addText(
          `AETHRIX  /  ${String(index + 1).padStart(2, "0")}`,
          {
            x: 0.65,
            y: 0.38,
            w: 4,
            h: 0.25,
            fontSize: 9,
            bold: true,
            charSpacing: 1.5,
            color: blue,
          }
        );

        slide.addText(item.title, {
          x: 0.65,
          y: 0.8,
          w: 12,
          h: 0.65,
          fontFace: "Aptos Display",
          fontSize: 25,
          bold: true,
          color: navy,
          fit: "shrink",
          valign: "middle",
          margin: 0,
        });

        if (item.subtitle) {
          slide.addText(item.subtitle, {
            x: 0.68,
            y: 1.48,
            w: 11.9,
            h: 0.38,
            fontSize: 11,
            color: muted,
            fit: "shrink",
          });
        }

        slide.addShape(pptx.ShapeType.line, {
          x: 0.65,
          y: 1.95,
          w: 12,
          h: 0,
          line: { color: "DCE5EF", width: 1 },
        });

        slide.addText("KEY DISCUSSION", {
          x: 0.75,
          y: 2.2,
          w: 5.2,
          h: 0.25,
          fontSize: 9,
          bold: true,
          charSpacing: 1.4,
          color: blue,
        });

        const bulletCount = Math.max(item.bullets.length, 1);
        const bulletHeight = Math.min(0.82, 3.55 / bulletCount);

        item.bullets.slice(0, 5).forEach((bullet, bulletIndex) => {
          const y = 2.62 + bulletIndex * bulletHeight;

          slide.addShape(pptx.ShapeType.ellipse, {
            x: 0.82,
            y: y + 0.12,
            w: 0.11,
            h: 0.11,
            line: { color: blue, transparency: 100 },
            fill: { color: blue },
          });

          slide.addText(bullet, {
            x: 1.08,
            y,
            w: 4.65,
            h: bulletHeight - 0.06,
            fontFace: "Aptos",
            fontSize: 12,
            color: ink,
            valign: "top",
            fit: "shrink",
            margin: 0.03,
            breakLine: false,
          });
        });

        slide.addShape(pptx.ShapeType.roundRect, {
          x: 6.15,
          y: 2.2,
          w: 6.4,
          h: 3.85,
          line: { color: "DCE5EF", width: 1 },
          fill: { color: white },
        });

        slide.addText(item.visualTitle || "KEY CONCEPTS", {
          x: 6.5,
          y: 2.5,
          w: 5.7,
          h: 0.35,
          fontFace: "Aptos Display",
          fontSize: 15,
          bold: true,
          color: navy,
          fit: "shrink",
        });

        const visualItems =
          item.visualItems.length > 0
            ? item.visualItems.slice(0, 5)
            : ["Concept", "Analysis", "Outcome"];

        const visualTop = 3.1;
        const visualGap = 0.12;
        const availableHeight = 2.5;

        const cardHeight = Math.min(
          0.58,
          (availableHeight - visualGap * (visualItems.length - 1)) /
            visualItems.length
        );

        visualItems.forEach((visualItem, visualIndex) => {
          const y =
            visualTop + visualIndex * (cardHeight + visualGap);

          slide.addShape(pptx.ShapeType.roundRect, {
            x: 6.55,
            y,
            w: 5.55,
            h: cardHeight,
            line: {
              color: visualIndex % 2 === 0 ? "D6E5F4" : "E1E8F0",
              width: 0.8,
            },
            fill: {
              color: visualIndex % 2 === 0 ? "EFF5FB" : "F6F8FB",
            },
          });

          slide.addShape(pptx.ShapeType.ellipse, {
            x: 6.75,
            y: y + cardHeight / 2 - 0.12,
            w: 0.24,
            h: 0.24,
            line: { color: blue, transparency: 100 },
            fill: { color: blue },
          });

          slide.addText(String(visualIndex + 1), {
            x: 6.75,
            y: y + cardHeight / 2 - 0.105,
            w: 0.24,
            h: 0.2,
            fontSize: 8,
            bold: true,
            color: white,
            align: "center",
            valign: "middle",
            margin: 0,
          });

          slide.addText(visualItem, {
            x: 7.15,
            y: y + 0.04,
            w: 4.65,
            h: cardHeight - 0.08,
            fontSize: 11,
            bold: true,
            color: navy,
            valign: "middle",
            fit: "shrink",
            margin: 0.02,
          });
        });

        slide.addShape(pptx.ShapeType.roundRect, {
          x: 0.75,
          y: 6.25,
          w: 11.8,
          h: 0.55,
          line: { color: "D7E5F2", width: 0.8 },
          fill: { color: pale },
        });

        slide.addText("KEY TAKEAWAY", {
          x: 0.95,
          y: 6.37,
          w: 1.45,
          h: 0.2,
          fontSize: 8,
          bold: true,
          charSpacing: 0.8,
          color: blue,
        });

        slide.addText(
          item.takeaway || "Review the key points discussed.",
          {
            x: 2.45,
            y: 6.33,
            w: 9.75,
            h: 0.32,
            fontSize: 10,
            color: ink,
            valign: "middle",
            fit: "shrink",
          }
        );

        slide.addText("AETHRIX  |  ACADEMIC PRESENTATION", {
          x: 0.75,
          y: 7.02,
          w: 6,
          h: 0.18,
          fontSize: 8,
          color: muted,
        });

        slide.addText(String(index + 1), {
          x: 12,
          y: 7.02,
          w: 0.4,
          h: 0.18,
          fontSize: 8,
          color: muted,
          align: "right",
        });

        if (item.sources.length > 0) {
          const sourceSlide = pptx.addSlide();
          sourceSlide.background = { color: "F7F9FC" };

          sourceSlide.addText("REFERENCES", {
            x: 0.8,
            y: 0.8,
            w: 10,
            h: 0.6,
            fontFace: "Aptos Display",
            fontSize: 26,
            bold: true,
            color: navy,
          });

          sourceSlide.addText(
            `Sources associated with: ${item.title}`,
            {
              x: 0.8,
              y: 1.5,
              w: 11,
              h: 0.35,
              fontSize: 12,
              color: muted,
            }
          );

          item.sources.forEach((source, sourceIndex) => {
            sourceSlide.addShape(pptx.ShapeType.ellipse, {
              x: 0.9,
              y: 2.2 + sourceIndex * 0.65,
              w: 0.16,
              h: 0.16,
              line: { color: blue, transparency: 100 },
              fill: { color: blue },
            });

            sourceSlide.addText(source, {
              x: 1.25,
              y: 2.12 + sourceIndex * 0.65,
              w: 10.8,
              h: 0.45,
              fontSize: 12,
              color: ink,
              fit: "shrink",
              valign: "middle",
            });
          });

          sourceSlide.addText("AETHRIX  |  REFERENCES", {
            x: 0.8,
            y: 7.02,
            w: 6,
            h: 0.18,
            fontSize: 8,
            color: muted,
          });
        }
      });

      const ending = pptx.addSlide();
      ending.background = { color: navy };

      ending.addText("AETHRIX", {
        x: 0.8,
        y: 0.65,
        w: 4,
        h: 0.35,
        fontSize: 13,
        bold: true,
        charSpacing: 3,
        color: "D5B37E",
      });

      ending.addShape(pptx.ShapeType.rect, {
        x: 0.85,
        y: 1.35,
        w: 0.9,
        h: 0.06,
        line: { color: gold, transparency: 100 },
        fill: { color: gold },
      });

      ending.addText("THANK YOU", {
        x: 0.85,
        y: 2.15,
        w: 11.5,
        h: 1.1,
        fontFace: "Aptos Display",
        fontSize: 42,
        bold: true,
        color: white,
        fit: "shrink",
      });

      ending.addText(presentationData.title, {
        x: 0.9,
        y: 3.45,
        w: 10.5,
        h: 0.8,
        fontSize: 18,
        color: "C5D4E5",
        fit: "shrink",
      });

      ending.addText("END OF PRESENTATION", {
        x: 0.9,
        y: 6.55,
        w: 5,
        h: 0.3,
        fontSize: 9,
        bold: true,
        charSpacing: 2,
        color: "B8C9DB",
      });

      const safeTitle = presentationData.title
        .replace(/[^a-z0-9]/gi, "_")
        .slice(0, 50);

      await pptx.writeFile({
        fileName: `${safeTitle || "AETHRIX_Presentation"}.pptx`,
      });
    } catch (error) {
      setPresentationError(
        error instanceof Error
          ? `PowerPoint export failed: ${error.message}`
          : "PowerPoint export failed."
      );
    }
  }

  // Correct loading screen
  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#100d0a] text-[#c6a77d]">
        Loading AETHRIX...
      </div>
    );
  }

  return (
    <main className="flex min-h-screen bg-[#100d0a] text-[#eee5d8]">

      {/* SUPPORT THE CREATOR POPUP */}
      {showDonation && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowDonation(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#765536]/50 bg-[#1c1712] p-7 shadow-2xl"
          >
            <div className="text-right">
              <button
                onClick={() => setShowDonation(false)}
                aria-label="Close donation popup"
                className="text-xl text-[#a8957e] hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="text-center">
              <div className="text-4xl text-[#d9b889]">♡</div>

              <h2 className="mt-4 text-2xl font-semibold text-[#e6c59b]">
                Support the Creator
              </h2>

              <p className="mt-4 text-sm leading-7 text-[#b5a28c]">
                AETHRIX is an independent project built with passion and
                dedication. Your support helps improve AETHRIX and build
                more useful features.
              </p>

              <div className="mt-7 rounded-2xl border border-[#765536]/40 bg-[#302216] p-5">
                <h3 className="text-xl font-semibold text-[#e6c59b]">
                  Nagad
                </h3>

                <p className="mt-2 text-xs text-[#a8957e]">
                  Approved Account
                </p>

                <p className="mt-3 break-all text-lg font-semibold tracking-wider text-white">
                  {NAGAD_NUMBER === "01738381585"
                    ? "Nagad number will be added soon"
                    : NAGAD_NUMBER}
                </p>

                <button
                  onClick={async () => {
                    if (
                      NAGAD_NUMBER === "01738381585"
                    ) {
                      alert("The Nagad number has not been configured yet.");
                      return;
                    }

                    try {
                      await navigator.clipboard.writeText(NAGAD_NUMBER);
                      alert("Nagad number copied!");
                    } catch {
                      alert("Could not copy the number. Please copy it manually.");
                    }
                  }}
                  disabled={
                    NAGAD_NUMBER === "01738381585"
                  }
                  className="mt-5 w-full rounded-xl bg-[#d9b889] px-4 py-3 text-sm font-semibold text-[#1c1712] transition hover:bg-[#e6c59b] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Copy Nagad Number
                </button>
              </div>

              <p className="mt-6 text-xs text-[#8e7b65]">
                Every contribution is appreciated. Thank you!
              </p>

              <p className="mt-3 text-xs text-[#d9b889]">
                — Tahmid
              </p>
            </div>
          </div>
        </div>
      )}

      <aside
        className={`${
          sidebarOpen ? "w-72" : "w-0"
        } shrink-0 overflow-hidden border-r border-[#493522]/40 bg-[#17110c] transition-all duration-300`}
      >
        <div className="flex h-full min-h-screen flex-col p-5">
          <h1 className="mb-2 text-2xl font-semibold tracking-[0.18em] text-[#d9b889]">
            AETHRIX
          </h1>

          <p className="mb-9 text-[10px] tracking-[0.3em] text-[#806c55]">
            INTELLIGENCE REDEFINED
          </p>

          <button
            onClick={createNewChat}
            disabled={isLoading}
            className="mb-7 rounded-xl border border-[#765536]/50 bg-[#302216] p-3 text-left text-sm text-[#e6c59b] hover:bg-[#44301e]"
          >
            ＋ New Chat
          </button>

          <p className="mb-4 text-[10px] tracking-[0.25em] text-[#806c55]">
            WORKSPACE
          </p>

          {tools.map((tool) => (
            <button
              key={tool.name}
              onClick={() => setActiveTool(tool.name)}
              className={`mb-2 flex items-center gap-3 rounded-xl p-3 text-left transition ${
                activeTool === tool.name
                  ? "bg-[#302216] text-[#e6c59b]"
                  : "text-[#a99882] hover:bg-[#241b13]"
              }`}
            >
              <span className="text-xl">{tool.icon}</span>
              <span className="text-sm">{tool.name}</span>
            </button>
          ))}

          <div className="mt-8 min-h-0 flex-1 border-t border-[#493522]/40 pt-5">
            <p className="mb-4 text-[10px] tracking-[0.25em] text-[#806c55]">
              RECENT CONVERSATIONS
            </p>

            <div className="max-h-[45vh] space-y-2 overflow-y-auto">
              {conversations.map((chat) => (
                <div
                  key={chat.id}
                  className={`flex items-center gap-1 rounded-lg ${
                    activeId === chat.id
                      ? "bg-[#302216]"
                      : "hover:bg-[#241b13]"
                  }`}
                >
                  <button
                    onClick={() => {
                      setActiveId(chat.id);
                      setActiveTool("Assistant");
                      setMessage("");
                      setSelectedImage(null);
                      setSelectedFile(null);
                    }}
                    className="min-w-0 flex-1 truncate p-3 text-left text-xs text-[#c6a77d]"
                  >
                    ◈ {chat.title}
                  </button>

                  <button
                    onClick={() => deleteChat(chat.id)}
                    disabled={isLoading}
                    title="Delete chat"
                    className="px-2 text-xs text-[#9b7559] hover:text-red-400"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#493522]/40 pt-5">
            <button
              onClick={() => setShowDonation(true)}
              className="w-full rounded-xl p-3 text-left text-sm text-[#d9b889] transition hover:bg-[#302216]"
            >
              ♡ Support the Creator
            </button>

            <p className="mt-3 text-[10px] text-[#594a3b]">
              Created by Tahmid Alam
            </p>
          </div>
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-[#493522]/40 px-5">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-xl text-[#c6a77d]"
          >
            ☰
          </button>

          <span className="text-xs tracking-[0.2em] text-[#b99b75]">
            {activeTool.toUpperCase()}
          </span>

          <span className="text-xs text-[#806c55]">V1.0</span>
        </header>

        <div className="flex flex-1 flex-col overflow-y-auto px-5 py-10">
          {activeTool === "Assistant" &&
          (!activeChat || activeChat.messages.length === 0) ? (
            <div className="m-auto w-full max-w-2xl text-center">
              <div className="mb-6 text-5xl text-[#a47b4e]">◈</div>

              <p className="mb-4 text-[10px] tracking-[0.4em] text-[#9b7955]">
                INTELLIGENCE WITHOUT BOUNDARIES
              </p>

              <h2 className="text-3xl font-light md:text-5xl">
                Welcome to{" "}
                <span className="text-[#bd9566]">AETHRIX</span>
              </h2>

              <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-[#806f5c]">
                One intelligent workspace for your ideas, creativity,
                documents and development.
              </p>

              <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {tools.map((tool) => (
                  <button
                    key={tool.name}
                    onClick={() => setActiveTool(tool.name)}
                    className="rounded-2xl border border-[#493522]/50 bg-[#19130e] p-6 text-left transition hover:border-[#a47b4e] hover:bg-[#241b13]"
                  >
                    <span className="text-2xl text-[#bd9566]">
                      {tool.icon}
                    </span>
                    <h3 className="mt-4 text-sm text-[#e6c59b]">
                      {tool.name}
                    </h3>
                    <p className="mt-2 text-xs text-[#806f5c]">
                      {tool.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : activeTool === "Assistant" ? (
            <div className="mx-auto w-full max-w-3xl space-y-6">
              {activeChat?.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.role === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-5 py-4 text-sm leading-7 ${
                      msg.role === "user"
                        ? "border border-[#765536]/30 bg-[#302216]"
                        : "border border-[#493522]/40 bg-[#19130e] text-[#d7c5ad]"
                    }`}
                  >
                    {msg.role === "assistant" && (
                      <p className="mb-2 text-[10px] tracking-[0.2em] text-[#bd9566]">
                        AETHRIX
                      </p>
                    )}

                    {msg.text}

                    {msg.imageDataUrl && (
                      <img
                        src={msg.imageDataUrl}
                        alt="Uploaded image"
                        className="mt-3 max-h-64 rounded-xl border border-[#765536]/30 object-contain"
                      />
                    )}

                    {msg.fileName && (
                      <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#765536]/40 bg-[#1c1510] p-3">
                        <span className="text-2xl text-[#bd9566]">▤</span>
                        <span className="max-w-55 truncate text-xs text-[#e6c59b]">
                          {msg.fileName}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {isLoading && (
                <p className="text-sm text-[#bd9566]">
                  AETHRIX is thinking...
                </p>
              )}
            </div>
          ) : activeTool === "Presentation Studio" ? (
            <div className="mx-auto w-full max-w-6xl">
              <div className="mb-8">
                <p className="mb-3 text-xs font-semibold tracking-[0.25em] text-blue-400">
                  AETHRIX WORKSPACE
                </p>

                <h2 className="text-3xl font-semibold text-white md:text-4xl">
                  Presentation Studio
                </h2>

                <p className="mt-3 max-w-2xl text-sm leading-7 text-[#a9b6c7]">
                  Create detailed academic presentations with structured
                  content, visual diagrams and professional PowerPoint
                  layouts.
                </p>
              </div>

              <div className="rounded-2xl border border-[#34445b] bg-[#172334] p-6">
                <label className="mb-3 block text-sm font-medium text-white">
                  What is your presentation about?
                </label>

                <textarea
                  value={presentationTopic}
                  onChange={(e) => setPresentationTopic(e.target.value)}
                  placeholder="Example: Challenges in Managing Construction Waste in Bangladesh"
                  rows={4}
                  className="w-full resize-y rounded-xl border border-[#40536d] bg-[#101b2a] p-4 text-sm text-white outline-none placeholder:text-[#718198] focus:border-blue-400"
                />

                <div className="mt-5 flex flex-wrap items-end gap-5">
                  <div>
                    <label className="mb-2 block text-sm text-[#c5d1e0]">
                      Number of slides
                    </label>

                    <select
                      value={presentationSlides}
                      onChange={(e) => setPresentationSlides(e.target.value)}
                      className="rounded-xl border border-[#40536d] bg-[#101b2a] px-4 py-3 text-sm text-white outline-none"
                    >
                      <option value="5">5 slides</option>
                      <option value="8">8 slides</option>
                      <option value="10">10 slides</option>
                      <option value="12">12 slides</option>
                    </select>
                  </div>

                  <button
                    onClick={generatePresentation}
                    disabled={
                      !presentationTopic.trim() || presentationLoading
                    }
                    className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {presentationLoading
                      ? "Generating presentation..."
                      : "✦ Generate Presentation"}
                  </button>
                </div>

                {presentationLoading && (
                  <div className="mt-5 rounded-xl border border-blue-400/20 bg-blue-400/5 p-4">
                    <p className="text-sm text-blue-200">
                      AETHRIX is researching and organizing your slides...
                    </p>
                    <p className="mt-2 text-xs text-blue-300/60">
                      This may take a little time.
                    </p>
                  </div>
                )}

                {presentationError && (
                  <p className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                    {presentationError}
                  </p>
                )}
              </div>

              {presentationData && (
                <div className="mt-10">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold tracking-[0.2em] text-blue-400">
                        PRESENTATION PREVIEW
                      </p>

                      <h3 className="mt-2 text-2xl font-semibold text-white">
                        {presentationData.title}
                      </h3>

                      <p className="mt-2 text-sm text-[#93a4ba]">
                        {presentationData.slides.length} content slides ·
                        Academic edition
                      </p>
                    </div>

                    <button
                      onClick={exportPresentation}
                      className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
                    >
                      ↓ Export PowerPoint
                    </button>
                  </div>

                  <div className="mb-5 rounded-2xl border border-[#34445b] bg-[#172334] p-5">
                    <p className="text-xs font-semibold tracking-wider text-blue-300">
                      PRESENTATION OVERVIEW
                    </p>
                    <p className="mt-3 text-lg font-semibold text-white">
                      {presentationData.title}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-[#a9b6c7]">
                      {presentationData.subtitle}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                    {presentationData.slides.map((slide, index) => (
                      <div
                        key={index}
                        className="overflow-hidden rounded-xl border border-[#d7e0eb] bg-white text-[#263445] shadow-lg"
                      >
                        <div className="flex items-center justify-between bg-[#142D4E] px-5 py-3">
                          <span className="text-[10px] font-bold tracking-[0.2em] text-white">
                            AETHRIX
                          </span>
                          <span className="text-[10px] tracking-wider text-blue-100">
                            SLIDE {String(index + 1).padStart(2, "0")}
                          </span>
                        </div>

                        <div className="p-6">
                          <p className="text-[10px] font-bold tracking-[0.2em] text-[#3478B8]">
                            ACADEMIC PRESENTATION
                          </p>

                          <h4 className="mt-3 text-xl font-bold leading-tight text-[#142D4E]">
                            {slide.title}
                          </h4>

                          {slide.subtitle && (
                            <p className="mt-2 text-xs leading-5 text-[#718096]">
                              {slide.subtitle}
                            </p>
                          )}

                          <div className="my-5 h-px bg-[#e4eaf1]" />

                          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <div>
                              <p className="mb-3 text-[10px] font-bold tracking-wider text-[#3478B8]">
                                KEY DISCUSSION
                              </p>

                              <ul className="space-y-3">
                                {slide.bullets.map((bullet, bulletIndex) => (
                                  <li
                                    key={bulletIndex}
                                    className="flex gap-2 text-xs leading-5 text-[#35465b]"
                                  >
                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3478B8]" />
                                    <span>{bullet}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="rounded-xl border border-[#dce5ef] bg-[#f7f9fc] p-4">
                              <p className="mb-3 text-xs font-bold text-[#142D4E]">
                                {slide.visualTitle}
                              </p>

                              <div className="space-y-2">
                                {slide.visualItems.map((item, itemIndex) => (
                                  <div
                                    key={itemIndex}
                                    className="flex items-center gap-3 rounded-lg border border-[#dce5ef] bg-white p-3"
                                  >
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3478B8] text-[10px] font-bold text-white">
                                      {itemIndex + 1}
                                    </span>
                                    <span className="text-xs font-medium text-[#243449]">
                                      {item}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>

                          {slide.takeaway && (
                            <div className="mt-5 rounded-lg border border-[#d7e5f2] bg-[#eaf1f8] p-4">
                              <p className="text-[9px] font-bold tracking-wider text-[#3478B8]">
                                KEY TAKEAWAY
                              </p>
                              <p className="mt-2 text-xs leading-5 text-[#243449]">
                                {slide.takeaway}
                              </p>
                            </div>
                          )}

                          {slide.sources.length > 0 && (
                            <div className="mt-4 border-t border-[#e4eaf1] pt-3">
                              <p className="text-[9px] font-bold text-[#718096]">
                                SOURCES
                              </p>
                              {slide.sources.map((source, sourceIndex) => (
                                <p
                                  key={sourceIndex}
                                  className="mt-1 wrap-break-word text-[10px] text-[#718096]"
                                >
                                  {source}
                                </p>
                              ))}
                            </div>
                          )}

                          <div className="mt-5 border-t border-[#e4eaf1] pt-3 text-[9px] tracking-wider text-[#8190a3]">
                            AETHRIX · ACADEMIC PRESENTATION
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={exportPresentation}
                    className="mt-8 w-full rounded-xl bg-blue-600 p-4 text-sm font-semibold text-white transition hover:bg-blue-500"
                  >
                    ↓ Download PowerPoint (.pptx)
                  </button>
                </div>
              )}
            </div>
          ) : activeTool === "Document Lab" ? (
            <div className="mx-auto w-full max-w-2xl">
              <div className="mb-8 text-center">
                <div className="mb-4 text-5xl text-[#a47b4e]">▤</div>

                <h2 className="text-3xl text-[#e6c59b]">
                  Document Lab
                </h2>

                <p className="mt-3 text-sm text-[#806f5c]">
                  Upload a PDF and explore its contents with AETHRIX.
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileUpload}
                className="hidden"
              />

              <div className="rounded-2xl border border-[#63472e]/50 bg-[#19130e] p-6">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-xl border border-dashed border-[#9a7046] p-8 text-center text-[#d9b889] hover:bg-[#302216]"
                >
                  <span className="text-3xl">＋</span>
                  <p className="mt-3 text-sm">Upload PDF Document</p>
                  <p className="mt-2 text-xs text-[#806c55]">
                    PDF only · Maximum 2 MB
                  </p>
                </button>

                {selectedFile && (
                  <div className="mt-5 flex items-center justify-between rounded-xl bg-[#302216] p-4">
                    <span className="truncate text-sm text-[#e6c59b]">
                      ▤ {selectedFile.name}
                    </span>

                    <button
                      onClick={() => setSelectedFile(null)}
                      className="ml-3 text-red-400"
                    >
                      ✕
                    </button>
                  </div>
                )}

                <textarea
                  value={documentQuestion}
                  onChange={(e) => setDocumentQuestion(e.target.value)}
                  placeholder="Ask anything about your PDF..."
                  rows={4}
                  className="mt-5 w-full resize-none rounded-xl border border-[#63472e]/50 bg-[#100d0a] p-4 text-sm text-[#eee5d8] outline-none placeholder:text-[#786650]"
                />

                <button
                  disabled={!selectedFile || documentLoading}
                  onClick={async () => {
                    if (!selectedFile) return;

                    setDocumentLoading(true);
                    setDocumentReply("");

                    try {
                      const response = await fetch("/api/chat", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          message:
                            documentQuestion.trim() ||
                            "Summarize this PDF in simple language.",
                          image: null,
                          file: {
                            name: selectedFile.name,
                            mimeType: selectedFile.mimeType,
                            dataUrl: selectedFile.dataUrl,
                          },
                          history: [],
                        }),
                      });

                      const data = await response.json();

                      if (!response.ok) {
                        throw new Error(
                          data.error || "Document analysis failed."
                        );
                      }

                      setDocumentReply(data.reply);
                    } catch (error) {
                      setDocumentReply(
                        error instanceof Error
                          ? error.message
                          : "Something went wrong."
                      );
                    } finally {
                      setDocumentLoading(false);
                    }
                  }}
                  className="mt-4 w-full rounded-xl bg-[#9a7046] p-4 text-sm font-medium text-[#120d08] disabled:opacity-40"
                >
                  {documentLoading
                    ? "Analyzing Document..."
                    : "Analyze Document →"}
                </button>
              </div>

              {documentReply && (
                <div className="mt-6 whitespace-pre-wrap rounded-2xl border border-[#63472e]/40 bg-[#19130e] p-6 text-sm leading-7 text-[#d7c5ad]">
                  <p className="mb-4 text-xs tracking-[0.2em] text-[#bd9566]">
                    AETHRIX ANALYSIS
                  </p>
                  {documentReply}
                </div>
              )}
            </div>
          ) : activeTool === "Image Creator" ? (
            <div className="m-auto w-full max-w-xl px-5">
              <div className="relative overflow-hidden rounded-3xl border border-[#765536]/40 bg-linear-to-b from-[#241a11] to-[#15100c] p-8 text-center shadow-2xl md:p-12">
                <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#bd9566]/10 blur-3xl" />

                <div className="relative">
                  <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-[#9a7046]/40 bg-[#302216] text-4xl text-[#d9b889]">
                    ✧
                  </div>

                  <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-[#9a7046]/40 bg-[#302216]/70 px-4 py-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#d9b889]" />
                    <span className="text-[10px] font-semibold tracking-[0.2em] text-[#d9b889]">
                      UNDER DEVELOPMENT
                    </span>
                  </div>

                  <h2 className="mt-7 text-3xl font-semibold text-[#eee5d8] md:text-4xl">
                    Image Creator
                  </h2>

                  <p className="mt-5 text-sm leading-7 text-[#b5a28c]">
                    I'm still working on this feature to make it better for everyone.
                  </p>

                  <p className="mt-3 text-sm leading-7 text-[#8e7b65]">
                    It isn't ready just yet, but I'm hoping to bring it to AETHRIX soon.
                  </p>

                  <div className="mx-auto my-7 h-px w-20 bg-[#765536]/60" />

                  <p className="text-sm font-medium text-[#d9b889]">
                    Thanks for your patience!
                  </p>

                  <p className="mt-5 text-xs tracking-wider text-[#806c55]">
                    — Tahmid
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="m-auto text-center">
              <div className="mb-5 text-5xl text-[#a47b4e]">◈</div>

              <h2 className="text-3xl text-[#e6c59b]">
                {activeTool}
              </h2>

              <p className="mt-4 text-sm text-[#806f5c]">
                This workspace is coming next.
              </p>
            </div>
          )}
        </div>

        {activeTool === "Assistant" && (
          <div className="mx-auto mb-8 w-full max-w-3xl px-5">
            {(selectedImage || selectedFile) && (
              <div className="mb-3 flex flex-wrap gap-3">
                {selectedImage && (
                  <div className="relative w-24">
                    <img
                      src={selectedImage.dataUrl}
                      alt="Image preview"
                      className="h-24 w-24 rounded-xl border border-[#765536]/50 object-cover"
                    />

                    <button
                      onClick={() => setSelectedImage(null)}
                      className="absolute -right-2 -top-2 rounded-full bg-red-700 px-2 py-1 text-xs text-white"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {selectedFile && (
                  <div className="relative flex max-w-[220px] items-center gap-3 rounded-xl border border-[#765536]/50 bg-[#241b13] p-3">
                    <span className="text-2xl text-[#bd9566]">▤</span>

                    <span className="truncate text-xs text-[#e6c59b]">
                      {selectedFile.name}
                    </span>

                    <button
                      onClick={() => setSelectedFile(null)}
                      className="text-xs text-red-400"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 rounded-2xl border border-[#63472e]/60 bg-[#1c1510] p-3">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
                className="hidden"
              />

              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileUpload}
                className="hidden"
              />

              <button
                onClick={() => imageInputRef.current?.click()}
                disabled={isLoading}
                title="Upload image"
                className="rounded-xl px-3 py-3 text-lg text-[#bd9566] hover:bg-[#302216] disabled:opacity-40"
              >
                ＋
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                title="Upload PDF"
                className="rounded-xl px-3 py-3 text-lg text-[#bd9566] hover:bg-[#302216] disabled:opacity-40"
              >
                ▤
              </button>

              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") sendMessage();
                }}
                placeholder="Explore something with AETHRIX..."
                className="min-w-0 flex-1 bg-transparent px-2 py-3 text-sm outline-none placeholder:text-[#786650]"
              />

              <button
                onClick={sendMessage}
                disabled={
                  (!message.trim() && !selectedImage && !selectedFile) ||
                  isLoading
                }
                className="rounded-xl bg-[#9a7046] px-5 py-3 text-[#120d08] disabled:opacity-40"
              >
                {isLoading ? "..." : "↑"}
              </button>
            </div>

            <p className="mt-3 text-center text-[10px] text-[#655442]">
              Upload JPG, PNG, WEBP or PDF · Maximum 2 MB
            </p>

            <p className="mt-1 text-center text-[10px] text-[#655442]">
              AETHRIX can make mistakes. Verify important information.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
