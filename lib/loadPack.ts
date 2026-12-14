import type { QuestionPack } from "@/types/content";
import samplePack from "@/data/packs/sample-v1.json";

const PACKS: Record<string, QuestionPack> = {
  [samplePack.id]: samplePack as QuestionPack,
};

export const DEFAULT_PACK_ID = samplePack.id;

export function listPacks(): Array<Pick<QuestionPack, "id" | "title">> {
  return Object.values(PACKS).map((pack) => ({
    id: pack.id,
    title: pack.title,
  }));
}

export function loadPack(packId: string = DEFAULT_PACK_ID): QuestionPack {
  const pack = PACKS[packId];
  if (!pack) {
    throw new Error(`Unknown pack: ${packId}`);
  }
  return pack;
}
