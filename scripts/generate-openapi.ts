import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { buildOpenApiSpec } from "../src/lib/openapi";

/** Writes docs/openapi.json. The base URL comes from NEXT_PUBLIC_SITE_URL. */
const out = "docs/openapi.json";
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(buildOpenApiSpec(), null, 2)}\n`);
console.log(`Wrote ${out}`);
