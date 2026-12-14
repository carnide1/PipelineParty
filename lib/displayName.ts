const STORAGE_KEY = "pipelineparty.displayName";

export function normalizeDisplayName(input: string): string {
  return input.trim().replace(/\s+/g, " ");
}

export function isValidDisplayName(name: string): boolean {
  const normalized = normalizeDisplayName(name);
  return normalized.length >= 2 && normalized.length <= 16;
}

export function readStoredDisplayName(): string {
  if (typeof window === "undefined") return "";
  try {
    return normalizeDisplayName(window.localStorage.getItem(STORAGE_KEY) ?? "");
  } catch {
    return "";
  }
}

export function writeStoredDisplayName(name: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, normalizeDisplayName(name));
  } catch {
    // ignore quota / private mode
  }
}
