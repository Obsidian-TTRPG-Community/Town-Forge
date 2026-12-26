// Bundles a test file with the esbuild we already have and runs it in Node.
import esbuild from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const outfile = join(mkdtempSync(join(tmpdir(), "town-forge-")), "test.mjs");
await esbuild.build({ entryPoints: [process.argv[2]], bundle: true, platform: "node", format: "esm", target: "node18", outfile, logLevel: "error", loader: { ".json": "json" } });
await import(pathToFileURL(outfile).href);
