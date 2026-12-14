"use client";

import { useCallback, useEffect, useState } from "react";
import {
  isValidDisplayName,
  normalizeDisplayName,
  readStoredDisplayName,
  writeStoredDisplayName,
} from "@/lib/displayName";

export function useDisplayName() {
  const [name, setNameState] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setNameState(readStoredDisplayName());
    setHydrated(true);
  }, []);

  const setName = useCallback((value: string) => {
    const normalized = normalizeDisplayName(value);
    setNameState(normalized);
    if (isValidDisplayName(normalized)) {
      writeStoredDisplayName(normalized);
    }
  }, []);

  return {
    name,
    setName,
    hydrated,
    valid: isValidDisplayName(name),
  };
}
