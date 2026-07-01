import { readFile } from "fs/promises";
import path from "path";

import { NextResponse, type NextRequest } from "next/server";

import { readClassCurriculum } from "@/lib/teacher/curriculum-store";

export const runtime = "nodejs";

const previewWidth = 420;

type RouteContext = {
  params: Promise<{
    classId: string;
  }>;
};

function placeholderResponse(pageNumber: number) {
  const pageLabel = pageNumber > 0 ? `Page ${pageNumber}` : "Page unavailable";
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="420" height="560" viewBox="0 0 420 560" role="img" aria-label="PDF page preview unavailable">
      <rect width="420" height="560" rx="8" fill="#f3f4f6"/>
      <rect x="74" y="72" width="272" height="352" rx="6" fill="#ffffff" stroke="#d1d5db" stroke-width="2"/>
      <path d="M282 72v66h64" fill="#e5e7eb" stroke="#d1d5db" stroke-width="2"/>
      <rect x="116" y="204" width="188" height="54" rx="6" fill="#fce7f3"/>
      <text x="210" y="240" text-anchor="middle" font-family="Arial, sans-serif" font-size="25" font-weight="700" fill="#9f1239">PDF</text>
      <text x="210" y="306" text-anchor="middle" font-family="Arial, sans-serif" font-size="17" font-weight="600" fill="#374151">${pageLabel}</text>
      <text x="210" y="340" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#6b7280">Preview unavailable</text>
    </svg>`;

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Hebbian-Preview-Status": "unavailable",
    },
  });
}

function parseNonNegativeInteger(value: string | null) {
  if (value === null || !/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function isPathInside(parentPath: string, childPath: string) {
  const relativePath = path.relative(parentPath, childPath);
  return (
    relativePath !== "" &&
    !relativePath.startsWith("..") &&
    !path.isAbsolute(relativePath)
  );
}

export async function GET(request: NextRequest, context: RouteContext) {
  const pageNumber = parseNonNegativeInteger(
    request.nextUrl.searchParams.get("page"),
  );

  try {
    const documentIndex = parseNonNegativeInteger(
      request.nextUrl.searchParams.get("document"),
    );

    if (documentIndex === null || pageNumber === null || pageNumber < 1) {
      return placeholderResponse(pageNumber ?? 0);
    }

    const { classId } = await context.params;
    const record = await readClassCurriculum(classId);
    const uploadedPdf = record.uploadedPdfs.at(documentIndex);

    if (!uploadedPdf) {
      return placeholderResponse(pageNumber);
    }

    const classRoot = path.resolve(
      process.cwd(),
      ".hoopoe-data",
      "classes",
      classId,
    );
    const uploadsRoot = path.join(classRoot, "uploads");
    const pdfPath = path.resolve(
      /* turbopackIgnore: true */ process.cwd(),
      uploadedPdf.storedPath,
    );

    if (!isPathInside(uploadsRoot, pdfPath)) {
      throw new Error("Stored PDF path is outside the class upload directory.");
    }

    const pdfBuffer = await readFile(pdfPath);
    const [{ getDocument }, { createCanvas }] = await Promise.all([
      import("pdfjs-dist/legacy/build/pdf.mjs"),
      import("@napi-rs/canvas"),
    ]);
    const loadingTask = getDocument({
      data: new Uint8Array(pdfBuffer),
      useSystemFonts: true,
    });
    const pdfDocument = await loadingTask.promise;

    try {
      if (pageNumber > pdfDocument.numPages) {
        return placeholderResponse(pageNumber);
      }

      const pdfPage = await pdfDocument.getPage(pageNumber);

      try {
        const baseViewport = pdfPage.getViewport({ scale: 1 });
        const viewport = pdfPage.getViewport({
          scale: previewWidth / baseViewport.width,
        });
        const canvas = createCanvas(
          Math.ceil(viewport.width),
          Math.ceil(viewport.height),
        );

        await pdfPage.render({
          canvas: canvas as unknown as HTMLCanvasElement,
          viewport,
          background: "rgb(255, 255, 255)",
        }).promise;

        const pngBuffer = canvas.toBuffer("image/png");

        return new NextResponse(new Uint8Array(pngBuffer), {
          status: 200,
          headers: {
            "Content-Type": "image/png",
            "Cache-Control": "private, max-age=3600",
            "Content-Disposition": `inline; filename="textbook-page-${pageNumber}.png"`,
            "X-Hebbian-Preview-Status": "ready",
          },
        });
      } finally {
        pdfPage.cleanup();
      }
    } finally {
      await loadingTask.destroy();
    }
  } catch (error) {
    console.error("Unable to render textbook page preview.", error);
    return placeholderResponse(pageNumber ?? 0);
  }
}
