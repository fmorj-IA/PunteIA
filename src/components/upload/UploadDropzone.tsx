"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { computeFileSha256 } from "@/lib/files/hash";
import { uploadDocumentAction } from "@/app/actions/documents";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface UploadDropzoneProps {
  existingHashes: Record<string, { id: string; docNumber: string }>;
}

export function UploadDropzone({ existingHashes }: UploadDropzoneProps) {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [statusText, setStatusText] = React.useState<string | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [duplicateInfo, setDuplicateInfo] = React.useState<{
    id: string;
    docNumber: string;
    hash: string;
  } | null>(null);

  async function processFile(file: File) {
    setDuplicateInfo(null);
    setIsProcessing(true);
    setStatusText("Calculando huella SHA-256 en local...");

    try {
      const hash = await computeFileSha256(file);
      const localMatch = existingHashes[hash];
      if (localMatch) {
        setDuplicateInfo({ id: localMatch.id, docNumber: localMatch.docNumber, hash });
        toast.warning("Archivo duplicado bloqueado por SHA-256 (0 tokens gastados).");
        setIsProcessing(false);
        setStatusText(null);
        return;
      }

      setStatusText("Extrayendo líneas y cruzando con albaranes...");
      const formData = new FormData();
      formData.append("file", file);

      const res = await uploadDocumentAction(formData);
      if (!res.ok) {
        if (res.duplicateOf) {
          setDuplicateInfo({
            id: res.duplicateOf.id,
            docNumber: res.duplicateOf.docNumber ?? res.duplicateOf.id,
            hash,
          });
          toast.warning(res.error ?? "Documento duplicado.");
        } else {
          toast.error(res.error ?? "No se pudo procesar el documento.");
        }
        setIsProcessing(false);
        setStatusText(null);
        return;
      }

      toast.success(
        res.mode === "ai"
          ? "Documento extraído con IA y cruzado."
          : "Documento procesado en Modo Demo y cruzado."
      );
      router.push(`/review/${res.documentId}`);
    } catch {
      toast.error("Error inesperado al procesar el archivo.");
      setIsProcessing(false);
      setStatusText(null);
    }
  }

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    void processFile(files[0]);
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
            ? "border-slate-900 bg-slate-100/80"
            : "border-slate-300 bg-white hover:border-slate-400"
        }`}
      >
        <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
            disabled={isProcessing}
          />

          {isProcessing ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-10 w-10 animate-spin text-slate-900" />
              <p className="text-sm font-semibold text-slate-900">{statusText}</p>
              <p className="text-xs text-slate-500">
                Redirigiendo a la vista de revisión al terminar...
              </p>
            </div>
          ) : (
            <>
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-900">
                <FileUp className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-slate-900">
                Arrastra tu factura o foto de albarán aquí
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Formatos admitidos: PDF, JPG, PNG y WEBP. Validación SHA-256 instantánea
                antes de llamar a la IA.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button onClick={() => inputRef.current?.click()}>
                  Seleccionar archivo
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {duplicateInfo ? (
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                Archivo idéntico ya subido ({duplicateInfo.docNumber})
              </p>
              <p className="mt-0.5 font-mono text-xs text-amber-800">
                SHA-256: {duplicateInfo.hash.slice(0, 24)}...
              </p>
            </div>
          </div>
          <Link
            href={`/review/${duplicateInfo.id}`}
            className={buttonVariants({ size: "sm", variant: "outline" })}
          >
            Abrir existente
          </Link>
        </div>
      ) : null}

      <div className="grid gap-3 text-xs text-slate-600 sm:grid-cols-2">
        <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white p-3">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Capa 1: Bloqueo pre-IA de duplicados exactos por SHA-256.</span>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white p-3">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-slate-700" />
          <span>Capa 2: Cruce automático con albaranes y precios históricos.</span>
        </div>
      </div>
    </div>
  );
}
