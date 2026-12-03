
"use client";

import { useEffect, useState } from "react";

export type Conversation = {
  id: string;
  title: string;
  messages: {
    id: number;
    text: string;
    role: "user" | "assistant";
  }[];
};

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("aethrix-conversations");

      if (saved) {
        setConversations(JSON.parse(saved));
      }
    } catch (error) {
      console.error("Could not load conversations:", error);
    }

    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;

    try {
      localStorage.setItem(
        "aethrix-conversations",
        JSON.stringify(conversations)
      );
    } catch (error) {
      console.error("Could not save conversations:", error);
    }
  }, [conversations, loaded]);

  return {
    conversations,
    setConversations,
    loaded,
  };
}
