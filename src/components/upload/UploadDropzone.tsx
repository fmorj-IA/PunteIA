"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, FileUp, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { computeFileSha256 } from "@/lib/files/hash";
import { uploadDocumentAction } from "@/app/actions/documents";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  UploadBatchResults,
  type BatchItemResult,
} from "@/components/upload/UploadBatchResults";

interface UploadDropzoneProps {
  existingHashes: Record<string, { id: string; docNumber: string }>;
}

export function UploadDropzone({ existingHashes }: UploadDropzoneProps) {
  const router = useRouter();
  const { t } = useI18n();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const cameraRef = React.useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = React.useState(false);
  const [statusText, setStatusText] = React.useState<string | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [batchResults, setBatchResults] = React.useState<BatchItemResult[]>([]);
  const [knownHashes, setKnownHashes] = React.useState(existingHashes);

  async function processFiles(fileList: File[]) {
    setBatchResults([]);
    setIsProcessing(true);
    const results: BatchItemResult[] = [];
    const localMap = { ...knownHashes };

    for (const file of fileList) {
      setStatusText(`${t.upload.hashingStatus} (${file.name})`);
      try {
        const hash = await computeFileSha256(file);
        const localMatch = localMap[hash];
        if (localMatch) {
          results.push({
            fileName: file.name,
            outcome: "duplicate",
            documentId: localMatch.id,
            docNumber: localMatch.docNumber,
            hash,
          });
          continue;
        }

        setStatusText(`${t.upload.extractingStatus} (${file.name})`);
        const formData = new FormData();
        formData.append("file", file);
        const res = await uploadDocumentAction(formData);

        if (!res.ok) {
          results.push(
            res.duplicateOf
              ? {
                  fileName: file.name,
                  outcome: "duplicate",
                  documentId: res.duplicateOf.id,
                  docNumber: res.duplicateOf.docNumber ?? res.duplicateOf.id,
                  hash,
                }
              : { fileName: file.name, outcome: "error", error: res.error }
          );
          continue;
        }

        if (res.documentId) {
          localMap[hash] = { id: res.documentId, docNumber: res.documentId };
        }
        results.push({
          fileName: file.name,
          outcome: "processed",
          documentId: res.documentId,
          hash,
        });

        if (fileList.length === 1 && res.documentId) {
          toast.success(
            res.mode === "ai"
              ? t.upload.singleExtractedAi
              : t.upload.singleExtractedDemo
          );
          router.push(`/review/${res.documentId}`);
          return;
        }
      } catch {
        results.push({ fileName: file.name, outcome: "error" });
      }
    }

    setKnownHashes(localMap);
    setBatchResults(results);
    setIsProcessing(false);
    setStatusText(null);

    if (results.length === 1 && results[0].outcome === "duplicate") {
      toast.warning(t.upload.dupToast);
    } else if (results.some((r) => r.outcome === "processed")) {
      toast.success(t.upload.batchDoneToast);
      router.refresh();
    } else {
      toast.error(t.upload.errorToast);
    }
  }

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    void processFiles(Array.from(files));
  }

  return (
    <div className="space-y-4">
      <Card
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed transition-colors ${
          dragging
            ? "border-slate-900 bg-slate-100/80 dark:border-sky-400 dark:bg-slate-800/60"
            : "border-slate-300 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-600"
        }`}
      >
        <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="application/pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
            disabled={isProcessing}
          />
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
            disabled={isProcessing}
          />

          {isProcessing ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-10 w-10 animate-spin text-slate-900 dark:text-sky-400" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {statusText}
              </p>
            </div>
          ) : (
            <>
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-sky-400">
                <FileUp className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
                {t.upload.dropTitle}
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                {t.upload.dropSubtitle}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button type="button" onClick={() => inputRef.current?.click()}>
                  {t.upload.selectFiles}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => cameraRef.current?.click()}
                >
                  <Camera className="h-4 w-4" />
                  {t.upload.cameraBtn}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <UploadBatchResults items={batchResults} />

      <div className="grid gap-3 text-xs text-slate-600 dark:text-slate-400 sm:grid-cols-2">
        <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{t.upload.layer1}</span>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-slate-700 dark:text-sky-400" />
          <span>{t.upload.layer2}</span>
        </div>
      </div>
    </div>
  );
}
