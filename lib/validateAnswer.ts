import { normalizeAnswer } from "@/lib/normalizeAnswer";

export type ValidateAnswerResult =
  | { ok: true; normalized: string }
  | { ok: false; normalized: string; reason: "empty" | "used" | "invalid" };

export function validateAnswer(args: {
  input: string;
  acceptedAliases: string[];
  usedNormalized: string[];
}): ValidateAnswerResult {
  const normalized = normalizeAnswer(args.input);
  if (!normalized) {
    return { ok: false, normalized, reason: "empty" };
  }

  if (args.usedNormalized.includes(normalized)) {
    return { ok: false, normalized, reason: "used" };
  }

  const aliasSet = new Set(
    args.acceptedAliases.map((alias) => normalizeAnswer(alias)).filter(Boolean),
  );

  if (!aliasSet.has(normalized)) {
    return { ok: false, normalized, reason: "invalid" };
  }

  return { ok: true, normalized };
}
