import type { QuestionPack } from "@/types/content";
import courseEasyPack from "@/data/packs/course-ece552-easy-v1.json";
import coursePack from "@/data/packs/course-ece552-v1.json";
import samplePack from "@/data/packs/sample-v1.json";

const PACKS: Record<string, QuestionPack> = {
  [courseEasyPack.id]: courseEasyPack as QuestionPack,
  [coursePack.id]: coursePack as QuestionPack,
  [samplePack.id]: samplePack as QuestionPack,
};

/** Default for new rooms: full ECE552 course pack. */
export const DEFAULT_PACK_ID = coursePack.id;

/** Host-facing pack list (easy first, then standard course, then sample). */
export function listPacks(): Array<Pick<QuestionPack, "id" | "title">> {
  return [
    {
      id: courseEasyPack.id,
      title: courseEasyPack.title,
    },
    {
      id: coursePack.id,
      title: coursePack.title,
    },
    {
      id: samplePack.id,
      title: samplePack.title,
    },
  ];
}

export function loadPack(packId: string = DEFAULT_PACK_ID): QuestionPack {
  const pack = PACKS[packId];
  if (!pack) {
    throw new Error(`Unknown pack: ${packId}`);
  }
  return pack;
}
