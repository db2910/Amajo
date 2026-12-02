// Node module hooks used by maintenance scripts that import the app's TypeScript sources.
// Resolves "@/..." to ./src/... and extensionless relative imports to .ts/.tsx files.
// Node 24 strips the TypeScript types itself; nothing is compiled or bundled.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const candidates = (base) => [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")];

function resolveFile(base) {
  return candidates(base).find((file) => existsSync(file) && !file.endsWith(path.sep));
}

export async function resolve(specifier, context, nextResolve) {
  let base;
  if (specifier.startsWith("@/")) base = path.join(root, "src", specifier.slice(2));
  else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:"))
    base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
  if (base && !path.extname(base)) {
    const file = resolveFile(base);
    if (file) return nextResolve(pathToFileURL(file).href, context);
  }
  if (base) return nextResolve(pathToFileURL(base).href, context);
  return nextResolve(specifier, context);
}
