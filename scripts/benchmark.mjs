#!/usr/bin/env node
/**
 * CLI B0: evalúa 25–30 PDFs/fotos reales con Vertex AI UE o Gemini API (store: false).
 * Uso:
 *   node scripts/benchmark.mjs <dir> [--ground-truth <json>] [--out <json>] [--no-retry] [--limit N] [--dry-run]
 */

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import {
  extractDocumentDetailed,
  getAiRuntimeConfig,
} from "../src/lib/ai/extractDocument.ts";
import {
  evaluateBenchmarkRun,
  GO_NO_GO_THRESHOLDS,
} from "../src/lib/ai/benchmarkMetrics.ts";

const MIME_BY_EXT = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function loadEnvLocal() {
  const envPath = join(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

function parseArgs(argv) {
  const args = {
    dir: null,
    groundTruthPath: null,
    outPath: null,
    allowFallbackRetry: true,
    limit: Infinity,
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--ground-truth") args.groundTruthPath = argv[++i] ?? null;
    else if (token === "--out") args.outPath = argv[++i] ?? null;
    else if (token === "--no-retry") args.allowFallbackRetry = false;
    else if (token === "--limit") args.limit = Number(argv[++i] ?? "0") || Infinity;
    else if (token === "--dry-run") args.dryRun = true;
    else if (!token.startsWith("--") && !args.dir) args.dir = token;
  }
  return args;
}

function discoverFiles(rootDir, depth = 0, out = []) {
  if (depth > 2) return out;
  for (const entry of readdirSync(rootDir).sort()) {
    const full = join(rootDir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      discoverFiles(full, depth + 1, out);
    } else {
      const ext = extname(entry).toLowerCase();
      if (MIME_BY_EXT[ext]) {
        out.push({ path: full, fileName: basename(full), mimeType: MIME_BY_EXT[ext] });
      }
    }
  }
  return out;
}

function fmtPct(val) {
  return val === null ? "N/A" : `${(val * 100).toFixed(1)}%`;
}

async function main() {
  loadEnvLocal();
  const args = parseArgs(process.argv.slice(2));
  if (!args.dir) {
    console.error(
      "Uso: node scripts/benchmark.mjs <dir> [--ground-truth <json>] [--out <json>] [--no-retry] [--limit N] [--dry-run]"
    );
    process.exit(1);
  }

  const absDir = resolve(args.dir);
  if (!existsSync(absDir)) {
    console.error(`Directorio no encontrado: ${absDir}`);
    process.exit(1);
  }

  const files = discoverFiles(absDir).slice(0, args.limit);
  const cfg = getAiRuntimeConfig();
  console.log(
    `[B0] Archivos detectados: ${files.length} | Proveedor IA: ${cfg.provider} | Modelo: ${cfg.model} (retry: ${args.allowFallbackRetry ? cfg.fallbackModel : "off"})`
  );

  if (args.dryRun) {
    for (const f of files) {
      console.log(`  - ${f.fileName} (${f.mimeType})`);
    }
    console.log(`[B0] DRY-RUN completado (${files.length} archivos, 0 llamadas a la API).`);
    return;
  }

  if (!cfg.configured) {
    console.error(
      "ERROR: Configura GEMINI_API_KEY o GOOGLE_GENAI_USE_VERTEXAI=true + GOOGLE_CLOUD_PROJECT en .env.local."
    );
    process.exit(1);
  }

  const groundTruth =
    args.groundTruthPath && existsSync(resolve(args.groundTruthPath))
      ? JSON.parse(readFileSync(resolve(args.groundTruthPath), "utf8"))
      : undefined;

  const outcomes = [];
  for (const file of files) {
    try {
      const base64Data = readFileSync(file.path).toString("base64");
      const res = await extractDocumentDetailed(
        { base64Data, mimeType: file.mimeType },
        { allowFallbackRetry: args.allowFallbackRetry }
      );
      outcomes.push({
        fileName: file.fileName,
        mimeType: file.mimeType,
        ok: true,
        docType: res.extracted.doc_type,
        modelUsed: res.modelUsed,
        retried: res.retried,
        mathBalanced: res.mathBalanced,
        latencyMs: res.latencyMs,
        hasHandwrittenNotes: res.extracted.has_handwritten_notes,
        lines: res.extracted.lines.map((l) => ({
          quantity: l.quantity,
          unit_price: l.unit_price,
        })),
        extracted: res.extracted,
      });
      console.log(
        `  OK  ${file.fileName} | ${res.extracted.doc_type} | ${res.modelUsed}${res.retried ? "*" : ""} | ${res.latencyMs}ms | lineas=${res.extracted.lines.length} | manuscrito=${res.extracted.has_handwritten_notes ? "SI" : "no"} | cuadre=${res.mathBalanced ? "OK" : "FAIL"}`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      outcomes.push({
        fileName: file.fileName,
        mimeType: file.mimeType,
        ok: false,
        error: message,
      });
      console.log(`  ERR ${file.fileName} | ${message}`);
    }
  }

  const summary = evaluateBenchmarkRun(outcomes, groundTruth);
  console.log("\n=== Resumen B0 Go/No-Go ===");
  console.log(`Procesados: ${summary.succeeded}/${summary.totalFiles} (errores: ${summary.failed}, reintentos: ${summary.retriedCount}, latencia media: ${summary.avgLatencyMs}ms)`);
  console.log(`Cuadre aritmético PDF (umbral ${GO_NO_GO_THRESHOLDS.pdfArithmeticPassRate * 100}%): ${fmtPct(summary.pdfArithmeticPassRate)} (${summary.pdfInvoicesCount} facturas PDF)`);
  console.log(`Exactitud qty/precio PDF (umbral ${GO_NO_GO_THRESHOLDS.pdfFieldAccuracy * 100}%): ${fmtPct(summary.pdfFieldAccuracy)}`);
  console.log(`Exactitud qty/precio foto (umbral ${GO_NO_GO_THRESHOLDS.photoFieldAccuracy * 100}%): ${fmtPct(summary.photoFieldAccuracy)}`);
  console.log(`Recall anotación manuscrita (umbral ${GO_NO_GO_THRESHOLDS.handwrittenRecall * 100}%): ${fmtPct(summary.handwrittenRecall)}`);
  console.log(`Veredicto: ${summary.goNoGo}`);
  if (summary.failedCriteria.length > 0) {
    console.log(`Criterios incumplidos: ${summary.failedCriteria.join("; ")}`);
  }
  if (!groundTruth) {
    console.log("Nota: pasa --ground-truth <archivo.json> para medir exactitud de campos y recall manuscrito.");
  }

  if (args.outPath) {
    const outFile = resolve(args.outPath);
    writeFileSync(outFile, JSON.stringify({ summary, outcomes }, null, 2));
    console.log(`Reporte guardado en: ${outFile}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
