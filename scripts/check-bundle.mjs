import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const ROOT = ".next/static";
// The API origin is expected in the bundle (NEXT_PUBLIC_* is inlined at build
// time). What must never ship is a seeded development password.
const FORBIDDEN = ["DevPass12345", "ChangeMe12345"];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (/\.(js|mjs|json|txt|html)$/.test(entry.name)) files.push(full);
  }

  return files;
}

try {
  const files = await walk(ROOT);
  const hits = [];

  for (const file of files) {
    const text = await readFile(file, "utf8");
    for (const needle of FORBIDDEN) {
      if (text.includes(needle)) hits.push({ file: relative(process.cwd(), file), needle });
    }
  }

  if (hits.length) {
    console.error("\n[check:bundle] forbidden strings found in the client bundle:\n");
    for (const hit of hits) console.error(`  ${hit.needle}  →  ${hit.file}`);
    console.error(
      "\nFix: keep dev-only literals inside a `process.env.NODE_ENV` branch, and never hardcode an API origin.\n",
    );
    process.exit(1);
  }

  console.log(`[check:bundle] ${files.length} client files scanned, no forbidden strings.`);
} catch (error) {
  if (error.code === "ENOENT") {
    console.log("[check:bundle] no .next/static directory (run `next build` first).");
    process.exit(0);
  }
  throw error;
}
