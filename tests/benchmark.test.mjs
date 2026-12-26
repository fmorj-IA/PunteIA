import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import {
  evaluateBenchmarkRun,
  GO_NO_GO_THRESHOLDS,
} from "../src/lib/ai/benchmarkMetrics.ts";

test("evaluateBenchmarkRun devuelve GO cuando todos los umbrales Go/No-Go se cumplen", () => {
  const items = [
    {
      fileName: "fac-1.pdf",
      mimeType: "application/pdf",
      ok: true,
      docType: "factura",
      modelUsed: "gemini-helium",
      retried: false,
      mathBalanced: true,
      latencyMs: 1200,
      hasHandwrittenNotes: false,
      lines: [{ quantity: 10, unit_price: 25.0 }],
    },
    {
      fileName: "alb-1.jpg",
      mimeType: "image/jpeg",
      ok: true,
      docType: "albaran",
      modelUsed: "gemini-helium",
      retried: false,
      mathBalanced: true,
      latencyMs: 1500,
      hasHandwrittenNotes: true,
      lines: [{ quantity: 8, unit_price: null }],
    },
  ];

  const groundTruth = {
    "fac-1.pdf": {
      has_handwritten_notes: false,
      lines: [{ quantity: 10, unit_price: 25.0 }],
    },
    "alb-1.jpg": {
      has_handwritten_notes: true,
      lines: [{ quantity: 8, unit_price: null }],
    },
  };

  const summary = evaluateBenchmarkRun(items, groundTruth);
  assert.equal(summary.totalFiles, 2);
  assert.equal(summary.succeeded, 2);
  assert.equal(summary.failed, 0);
  assert.equal(summary.pdfArithmeticPassRate, 1);
  assert.equal(summary.pdfFieldAccuracy, 1);
  assert.equal(summary.photoFieldAccuracy, 1);
  assert.equal(summary.handwrittenRecall, 1);
  assert.equal(summary.goNoGo, "GO");
  assert.equal(summary.failedCriteria.length, 0);
  assert.equal(GO_NO_GO_THRESHOLDS.pdfArithmeticPassRate, 0.85);
  assert.equal(GO_NO_GO_THRESHOLDS.handwrittenRecall, 0.95);
});

test("evaluateBenchmarkRun devuelve NO_GO cuando cuadre PDF <85% o recall manuscrito <95%", () => {
  const items = [
    {
      fileName: "fac-1.pdf",
      mimeType: "application/pdf",
      ok: true,
      docType: "factura",
      modelUsed: "gemini-helium",
      retried: true,
      mathBalanced: false,
      latencyMs: 2000,
      hasHandwrittenNotes: false,
      lines: [{ quantity: 10, unit_price: 20 }],
    },
    {
      fileName: "fac-2.pdf",
      mimeType: "application/pdf",
      ok: true,
      docType: "factura",
      modelUsed: "gemini-helium",
      retried: false,
      mathBalanced: true,
      latencyMs: 1000,
      hasHandwrittenNotes: false,
      lines: [{ quantity: 5, unit_price: 10 }],
    },
    {
      fileName: "alb-1.jpg",
      mimeType: "image/jpeg",
      ok: true,
      docType: "albaran",
      modelUsed: "gemini-helium",
      retried: false,
      mathBalanced: true,
      latencyMs: 1400,
      hasHandwrittenNotes: false, // Falso negativo
      lines: [{ quantity: 8, unit_price: null }],
    },
  ];

  const groundTruth = {
    "alb-1.jpg": {
      has_handwritten_notes: true,
      lines: [{ quantity: 8, unit_price: null }],
    },
  };

  const summary = evaluateBenchmarkRun(items, groundTruth);
  assert.equal(summary.pdfArithmeticPassRate, 0.5);
  assert.equal(summary.handwrittenRecall, 0);
  assert.equal(summary.goNoGo, "NO_GO");
  assert.ok(summary.failedCriteria.some((c) => c.includes("pdfArithmeticPassRate")));
  assert.ok(summary.failedCriteria.some((c) => c.includes("handwrittenRecall")));
});

test("scripts/benchmark.mjs --dry-run lista archivos soportados y termina con exit 0 sin red", () => {
  const dir = mkdtempSync(join(tmpdir(), "punteia-b0-"));
  try {
    writeFileSync(join(dir, "factura-01.pdf"), "%PDF-1.4");
    writeFileSync(join(dir, "albaran-01.jpg"), "fake-jpg");
    writeFileSync(join(dir, "notas.txt"), "ignorar");

    const output = execFileSync(
      process.execPath,
      ["scripts/benchmark.mjs", dir, "--dry-run"],
      { encoding: "utf8" }
    );

    assert.match(output, /factura-01\.pdf/);
    assert.match(output, /albaran-01\.jpg/);
    assert.doesNotMatch(output, /notas\.txt/);
    assert.match(output, /2/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
