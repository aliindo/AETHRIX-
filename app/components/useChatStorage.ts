
"use client";

import { useEffect, useState } from "react";

export function useChatStorage<T>(
  storageKey: string,
  initialValue: T
) {
  const [data, setData] = useState<T>(initialValue);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedData = localStorage.getItem(storageKey);

      if (savedData) {
        setData(JSON.parse(savedData));
      }
    } catch (error) {
      console.error("Could not load saved chat:", error);
    }

    setLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (!loaded) return;

    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch (error) {
      console.error("Could not save chat:", error);
    }
  }, [data, loaded, storageKey]);

  return [data, setData] as const;
}
