import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

type Pack = {
  id: string;
  title: string;
  questions: Array<{
    id: string;
    prompt: string;
    answers: string[];
  }>;
};

const MIN_ANSWERS = 3;
const packsDir = path.join(process.cwd(), "data", "packs");

async function main() {
  const files = (await readdir(packsDir)).filter((f) => f.endsWith(".json"));
  if (files.length === 0) {
    throw new Error(`No pack JSON files in ${packsDir}`);
  }

  let errors = 0;

  for (const file of files) {
    const raw = await readFile(path.join(packsDir, file), "utf8");
    const pack = JSON.parse(raw) as Pack;
    console.log(`Checking ${file} (${pack.questions.length} questions)`);

    if (!pack.id || !pack.title) {
      console.error(`  ✗ missing id/title`);
      errors += 1;
    }

    const ids = new Set<string>();
    for (const q of pack.questions) {
      if (!q.id || !q.prompt) {
        console.error(`  ✗ question missing id/prompt`);
        errors += 1;
        continue;
      }
      if (ids.has(q.id)) {
        console.error(`  ✗ duplicate question id ${q.id}`);
        errors += 1;
      }
      ids.add(q.id);
      if (!Array.isArray(q.answers) || q.answers.length < MIN_ANSWERS) {
        console.error(
          `  ✗ ${q.id} has ${q.answers?.length ?? 0} answers (need ≥ ${MIN_ANSWERS})`,
        );
        errors += 1;
      }
    }
  }

  if (errors > 0) {
    console.error(`\n${errors} pack validation error(s)`);
    process.exit(1);
  }

  console.log("All packs OK");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
