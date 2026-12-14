import type { QuestionPack } from "@/types/content";
import coursePack from "@/data/packs/course-ece552-v1.json";
import samplePack from "@/data/packs/sample-v1.json";

const PACKS: Record<string, QuestionPack> = {
  [coursePack.id]: coursePack as QuestionPack,
  [samplePack.id]: samplePack as QuestionPack,
};

/** Default for new rooms: ECE552 course pack. */
export const DEFAULT_PACK_ID = coursePack.id;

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
