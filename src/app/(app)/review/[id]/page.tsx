import { notFound } from "next/navigation";
import { getReviewContext } from "@/lib/demoStore";
import { SplitReviewClient } from "@/components/review/SplitReviewClient";

export const dynamic = "force-dynamic";

export default async function ReviewDocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { document: doc, matchedAlbaranes, historicalPrices } =
    getReviewContext(id);

  if (!doc) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-7xl">
      <SplitReviewClient
        document={doc}
        matchedAlbaranes={matchedAlbaranes}
        historicalPrices={historicalPrices}
      />
    </div>
  );
}
