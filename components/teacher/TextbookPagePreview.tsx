"use client";

import Image from "next/image";
import { useState } from "react";

export function TextbookPagePreview({
  classId,
  documentIndex,
  pageReference,
}: {
  classId: string;
  documentIndex: number;
  pageReference: number;
}) {
  const [failed, setFailed] = useState(false);
  const hasReference =
    Number.isInteger(documentIndex) &&
    documentIndex >= 0 &&
    Number.isInteger(pageReference) &&
    pageReference > 0;

  if (!hasReference || failed) {
    return (
      <aside className="lesson-page-placeholder" aria-label="No textbook page preview">
        <span className="lesson-page-placeholder-mark">PDF</span>
        <strong>
          {pageReference > 0 ? `Page ${pageReference}` : "No page reference"}
        </strong>
        <span>Textbook preview unavailable</span>
      </aside>
    );
  }

  const previewUrl = `/api/teacher/classes/${encodeURIComponent(classId)}/pdf-page?document=${documentIndex}&page=${pageReference}`;

  return (
    <aside className="lesson-page-preview" aria-label={`Textbook page ${pageReference}`}>
      <div className="lesson-page-preview-label">
        <span>Textbook reference</span>
        <strong>Page {pageReference}</strong>
      </div>
      <Image
        src={previewUrl}
        alt={`Textbook page ${pageReference}`}
        width={420}
        height={560}
        sizes="(max-width: 767px) 100vw, 28vw"
        className="lesson-page-preview-image"
        onError={() => setFailed(true)}
        unoptimized
      />
    </aside>
  );
}

