
"use client";

import { useEffect, useState } from "react";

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
  name: string;
  mimeType: string;
  dataUrl: string;
};

type SelectedFile = {
  name: string;
  mimeType: string;
  dataUrl: string;
};

export default function Home() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [message, setMessage] = useState("");
  const [selectedImage, setSelectedImage] =
    useState<SelectedImage | null>(null);
  const [selectedFile, setSelectedFile] =
    useState<SelectedFile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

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
      setSelectedImage(null);
      setSelectedFile(null);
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

  function handleImageUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      alert("Please upload a JPG, PNG, or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert("Image size must be less than 2 MB.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSelectedImage({
          name: file.name,
          mimeType: file.type,
          dataUrl: reader.result,
        });

        setSelectedFile(null);
      }
    };

    reader.onerror = () => {
      alert("Could not read this image. Please try again.");
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  }

  function handleFileUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (file.type !== "application/pdf") {
      alert("Please upload a PDF file.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert("PDF size must be less than 2 MB.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSelectedFile({
          name: file.name,
          mimeType: file.type,
          dataUrl: reader.result,
        });

        setSelectedImage(null);
      }
    };

    reader.onerror = () => {
      alert("Could not read this PDF.");
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  }

  async function sendMessage() {
    const text = message.trim();
    const imageToSend = selectedImage;
    const fileToSend = selectedFile;

    if (
      (!text && !imageToSend && !fileToSend) ||
      !activeId ||
      isLoading
    ) {
      return;
    }

    const chatId = activeId;

    const userMessage: Message = {
      id: Date.now(),
      text:
        text ||
        (imageToSend
          ? "Please analyze this image."
          : "Please analyze this PDF."),
      role: "user",
      ...(imageToSend
        ? { imageDataUrl: imageToSend.dataUrl }
        : {}),
      ...(fileToSend
        ? { fileName: fileToSend.name }
        : {}),
    };

    setConversations((previous) =>
      previous.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              title:
                chat.messages.length === 0
                  ? (
                      text ||
                      (imageToSend
                        ? "Image analysis"
                        : "PDF analysis")
                    ).slice(0, 30)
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
          message:
            text ||
            (imageToSend
              ? "Please analyze this image."
              : "Please analyze this PDF."),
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

      const aiMessage: Message = {
        id: Date.now() + 1,
        text: data.reply,
        role: "assistant",
      };

      setConversations((previous) =>
        previous.map((chat) =>
          chat.id === chatId
            ? {
                ...chat,
                messages: [...chat.messages, aiMessage],
              }
            : chat
        )
      );
    } catch (error) {
      console.error("AETHRIX Error:", error);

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
                        : "Sorry, I couldn't connect to the AI.",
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

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#100d0a] text-[#c6a77d]">
        Loading AETHRIX...
      </div>
    );
  }

  return (
    <main className="flex min-h-screen bg-[#100d0a] text-[#eee5d8]">
      <aside className="hidden w-72 shrink-0 flex-col border-r border-[#493522]/40 bg-[#17110c] p-5 md:flex">
        <div className="mb-10">
          <h1 className="text-2xl font-semibold tracking-[0.18em] text-[#d9b889]">
            AETHRIX
          </h1>
          <p className="mt-2 text-[10px] tracking-[0.3em] text-[#806c55]">
            INTELLIGENCE REDEFINED
          </p>
        </div>

        <button
          onClick={createNewChat}
          disabled={isLoading}
          className="w-full rounded-xl border border-[#765536]/50 bg-[#302216] px-4 py-3 text-left text-sm text-[#e6c59b] transition hover:bg-[#44301e] disabled:opacity-50"
        >
          <span className="mr-2">＋</span>
          New conversation
        </button>

        <p className="mb-3 mt-9 text-[10px] font-semibold tracking-[0.25em] text-[#806c55]">
          YOUR CONVERSATIONS
        </p>

        <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
          {conversations.map((chat) => (
            <div
              key={chat.id}
              className={`flex items-center gap-2 rounded-lg px-2 transition ${
                activeId === chat.id
                  ? "bg-[#302216]"
                  : "hover:bg-[#241b13]"
              }`}
            >
              <button
                onClick={() => {
                  if (isLoading) return;
                  setActiveId(chat.id);
                  setMessage("");
                  setSelectedImage(null);
                  setSelectedFile(null);
                }}
                className={`min-w-0 flex-1 truncate py-3 text-left text-sm ${
                  activeId === chat.id
                    ? "text-[#e4c49a]"
                    : "text-[#9b8a76]"
                }`}
              >
                ◈ &nbsp; {chat.title}
              </button>

              <button
                onClick={() => deleteChat(chat.id)}
                disabled={isLoading}
                title="Delete conversation"
                className="rounded-md px-2 py-2 text-xs text-[#9b7559] transition hover:bg-red-950 hover:text-red-400 disabled:opacity-40"
              >
                🗑
              </button>
            </div>
          ))}
        </div>

        <div className="mt-auto border-t border-[#493522]/40 pt-5">
          <p className="text-xs text-[#806c55]">AETHRIX AI</p>
          <p className="mt-1 text-[10px] text-[#594a3b]">
            Created by Tahmid Alam
          </p>
        </div>
      </aside>

      <section className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-[#493522]/40 px-5 md:px-8">
          <div className="flex items-center gap-3">
            <span className="text-lg text-[#c6a77d] md:hidden">◈</span>
            <span className="text-sm text-[#c6a77d]">AETHRIX</span>
            <span className="text-xs text-[#705b45]">/ Assistant</span>
          </div>

          <div className="rounded-full border border-[#493522]/50 px-3 py-1.5 text-[10px] tracking-widest text-[#b99b75]">
            PERSONAL WORKSPACE
          </div>
        </header>

        <div className="flex flex-1 flex-col overflow-y-auto px-4 py-8 md:px-12">
          {!activeChat || activeChat.messages.length === 0 ? (
            <div className="m-auto w-full max-w-2xl text-center">
              <div className="mb-7 text-5xl text-[#a47b4e]">◈</div>

              <p className="mb-4 text-[10px] tracking-[0.4em] text-[#9b7955]">
                INTELLIGENCE WITHOUT BOUNDARIES
              </p>

              <h2 className="text-3xl font-light leading-tight text-[#eee5d8] md:text-5xl">
                What can I help
                <span className="text-[#bd9566]"> you </span>
                with?
              </h2>

              <p className="mx-auto mt-5 max-w-md text-sm leading-7 text-[#806f5c]">
                A new space for ideas, questions, discoveries and possibilities.
              </p>

              <div className="mt-10 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
                <button
                  onClick={() =>
                    setMessage("Help me understand a complex topic.")
                  }
                  className="rounded-xl border border-[#493522]/50 bg-[#19130e] p-4 text-sm text-[#c6a77d] transition hover:border-[#9b7955]/60 hover:bg-[#241b13]"
                >
                  <span className="mb-2 block text-lg">✧</span>
                  Explain something complex
                </button>

                <button
                  onClick={() =>
                    setMessage("Help me generate creative ideas.")
                  }
                  className="rounded-xl border border-[#493522]/50 bg-[#19130e] p-4 text-sm text-[#c6a77d] transition hover:border-[#9b7955]/60 hover:bg-[#241b13]"
                >
                  <span className="mb-2 block text-lg">◇</span>
                  Generate creative ideas
                </button>
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-3xl space-y-6">
              {activeChat.messages.map((msg) => (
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
                        ? "rounded-br-sm border border-[#765536]/30 bg-[#302216] text-[#eee5d8]"
                        : "rounded-bl-sm border border-[#493522]/40 bg-[#19130e] text-[#d7c5ad]"
                    }`}
                  >
                    {msg.role === "assistant" && (
                      <p className="mb-2 text-[10px] tracking-[0.2em] text-[#bd9566]">
                        AETHRIX
                      </p>
                    )}

                    {msg.imageDataUrl && (
                      <img
                        src={msg.imageDataUrl}
                        alt="Uploaded image"
                        className="mb-3 max-h-72 max-w-full rounded-xl border border-[#765536]/40 object-contain"
                      />
                    )}

                    {msg.fileName && (
                      <div className="mb-3 flex items-center gap-2 rounded-lg border border-[#765536]/40 bg-[#19130e] px-3 py-2">
                        <span className="text-lg text-[#bd9566]">PDF</span>
                        <span className="max-w-52 truncate text-xs text-[#e6c59b]">
                          {msg.fileName}
                        </span>
                      </div>
                    )}

                    {msg.text}
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="text-sm text-[#bd9566]">
                  AETHRIX is thinking...
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-4 pb-6 md:px-12 md:pb-9">
          <div className="mx-auto max-w-3xl">
            {(selectedImage || selectedFile) && (
              <div className="mb-3 flex items-center gap-3 rounded-xl border border-[#63472e]/60 bg-[#1c1510] p-3">
                {selectedImage ? (
                  <img
                    src={selectedImage.dataUrl}
                    alt="Image preview"
                    className="h-16 w-16 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-[#302216] text-lg font-bold text-[#d9b889]">
                    PDF
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-[#e6c59b]">
                    {selectedImage?.name || selectedFile?.name}
                  </p>
                  <p className="text-xs text-[#806c55]">
                    File ready to send
                  </p>
                </div>

                <button
                  onClick={() => {
                    setSelectedImage(null);
                    setSelectedFile(null);
                  }}
                  className="rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-red-950/40"
                  title="Remove attachment"
                >
                  ✕
                </button>
              </div>
            )}

            <div className="flex items-end gap-2 rounded-2xl border border-[#63472e]/60 bg-[#1c1510] p-3 shadow-2xl shadow-black/20 transition focus-within:border-[#a47b4e]">
              <label
                htmlFor="aethrix-image-upload"
                className="mb-1 flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#63472e]/50 text-xl text-[#c6a77d] transition hover:bg-[#302216]"
                title="Upload image"
              >
                +
              </label>

              <input
                id="aethrix-image-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
                disabled={isLoading}
                className="hidden"
              />

              <label
                htmlFor="aethrix-pdf-upload"
                className="mb-1 flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#63472e]/50 text-xs font-semibold text-[#c6a77d] transition hover:bg-[#302216]"
                title="Upload PDF"
              >
                PDF
              </label>

              <input
                id="aethrix-pdf-upload"
                type="file"
                accept="application/pdf"
                onChange={handleFileUpload}
                disabled={isLoading}
                className="hidden"
              />

              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Message AETHRIX..."
                rows={1}
                className="max-h-40 min-h-12 flex-1 resize-none bg-transparent px-3 py-3 text-sm text-[#eee5d8] outline-none placeholder:text-[#786650]"
              />

              <button
                onClick={sendMessage}
                disabled={
                  (!message.trim() && !selectedImage && !selectedFile) ||
                  isLoading
                }
                className="mb-1 rounded-xl bg-[#9a7046] px-5 py-3 text-sm font-medium text-[#120d08] transition hover:bg-[#bd9566] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isLoading ? "..." : "↑"}
              </button>
            </div>

            <p className="mt-3 text-center text-[10px] tracking-wide text-[#655442]">
              AETHRIX can make mistakes. Verify important information.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

