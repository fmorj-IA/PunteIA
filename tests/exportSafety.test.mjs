import test from "node:test";
import assert from "node:assert/strict";
import {
  getCurrentMonthDateRange,
  sanitizeCsvCell,
} from "../src/lib/files/csv.ts";

test("sanitizeCsvCell neutraliza CSV Formula Injection y preserva texto normal", () => {
  assert.equal(sanitizeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(sanitizeCsvCell("+1+1"), "'+1+1");
  assert.equal(sanitizeCsvCell("-SUM(A1)"), "'-SUM(A1)");
  assert.equal(sanitizeCsvCell("@HYPERLINK(x)"), "'@HYPERLINK(x)");
  assert.equal(sanitizeCsvCell("\t=1+2"), "'\t=1+2");
  assert.equal(sanitizeCsvCell("\r+1"), "'\r+1");
  assert.equal(sanitizeCsvCell("  =2+2"), "'  =2+2");

  assert.equal(
    sanitizeCsvCell("Distribuciones López S.L."),
    "Distribuciones López S.L."
  );
  assert.equal(sanitizeCsvCell("FAC-2026-001"), "FAC-2026-001");
  assert.equal(sanitizeCsvCell(null), "");
  assert.equal(sanitizeCsvCell(undefined), "");
  assert.equal(sanitizeCsvCell(""), "");
});

test("getCurrentMonthDateRange calcula dinámicamente mes actual y años bisiestos", () => {
  assert.deepEqual(
    getCurrentMonthDateRange(new Date("2027-01-01T12:00:00Z")),
    { from: "2027-01-01", to: "2027-01-31" }
  );
  assert.deepEqual(
    getCurrentMonthDateRange(new Date("2028-02-15T12:00:00Z")),
    { from: "2028-02-01", to: "2028-02-29" }
  );
  assert.deepEqual(
    getCurrentMonthDateRange(new Date("2026-12-26T12:00:00Z")),
    { from: "2026-12-01", to: "2026-12-31" }
  );
});
