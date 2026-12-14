"use client";

import { useCallback, useState } from "react";
import {
  isValidDisplayName,
  normalizeDisplayName,
  readStoredDisplayName,
  writeStoredDisplayName,
} from "@/lib/displayName";

export function useDisplayName() {
  const [name, setNameState] = useState(() =>
    typeof window === "undefined" ? "" : readStoredDisplayName(),
  );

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
    hydrated: true,
    valid: isValidDisplayName(name),
  };
}
