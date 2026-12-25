import { notFound } from "next/navigation";
import { getDocumentById } from "@/lib/demoStore";
import { SplitReviewClient } from "@/components/review/SplitReviewClient";

export const dynamic = "force-dynamic";

export default async function ReviewDocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const doc = getDocumentById(id);

  if (!doc) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-7xl">
      <SplitReviewClient document={doc} />
    </div>
  );
}
