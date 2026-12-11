import { useEffect, useRef, useState, type DragEvent } from "react";
import { awaPdfFilename } from "../lib/awaNumber";
import { imagesToPdfBytes, type PdfImageSource } from "../lib/imagesToPdf";
import { downloadPdfBytes } from "../lib/pdfDownload";
import { readAwaNumber } from "../lib/readAwaNumber";
import "./ImagesToPdfPage.css";

const MAX_IMAGES = 40;
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_EDGE = 2200;

type AwaStatus = "reading" | "ready" | "missing" | "error";

type QueuedImage = {
  id: string;
  name: string;
  previewUrl: string;
  source: PdfImageSource;
  awaNumber: string;
  awaStatus: AwaStatus;
};

function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif|heic|heif)$/i.test(file.name);
}

function imageHasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const data = ctx.getImageData(0, 0, width, height).data;
  for (let i = 3; i < data.length; i += 32) {
    if ((data[i] ?? 255) < 250) return true;
  }
  return false;
}

async function fileToPdfImage(file: File): Promise<PdfImageSource> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Could not draw the image.");
    ctx.drawImage(bitmap, 0, 0, width, height);
    const jpegFile = file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name);
    const transparent = !jpegFile && imageHasTransparency(ctx, width, height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (value) => (value ? resolve(value) : reject(new Error("Could not encode the image."))),
        transparent ? "image/png" : "image/jpeg",
        0.9,
      );
    });
    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      kind: transparent ? "png" : "jpg",
    };
  } finally {
    bitmap.close();
  }
}

export function ImagesToPdfPage() {
  const [images, setImages] = useState<QueuedImage[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<1 | 2 | 3>(1);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  useEffect(() => {
    return () => {
      for (const image of imagesRef.current) URL.revokeObjectURL(image.previewUrl);
    };
  }, []);

  function release(image: QueuedImage) {
    URL.revokeObjectURL(image.previewUrl);
  }

  async function addFiles(files: File[]) {
    const picked = files.filter(isImageFile);
    const skippedType = files.length - picked.length;
    const room = MAX_IMAGES - images.length;
    const accepted = picked.slice(0, Math.max(0, room));
    const tooMany = picked.length - accepted.length;
    const notes: string[] = [];
    if (skippedType) notes.push(skippedType === 1 ? "1 file was not an image." : `${skippedType} files were not images.`);
    if (tooMany) notes.push(`Only ${MAX_IMAGES} images fit in one PDF.`);

    const next: QueuedImage[] = [];
    const failed: string[] = [];
    for (const file of accepted) {
      if (file.size > MAX_BYTES) {
        failed.push(`${file.name} is over 25 MB.`);
        continue;
      }
      try {
        const source = await fileToPdfImage(file);
        next.push({
          id: crypto.randomUUID(),
          name: file.name,
          previewUrl: URL.createObjectURL(file),
          source,
          awaNumber: "",
          awaStatus: "reading",
        });
      } catch {
        failed.push(`Couldn't read ${file.name}. Save it as a JPG or PNG and try again.`);
      }
    }
    if (failed.length) notes.push(...failed);
    if (next.length) {
      setImages((current) => [...current, ...next]);
      setSelectedId((current) => current ?? next[0]?.id ?? null);
      setZoom(1);
      startAwaReads(next);
    }
    setError(notes.length ? notes.join(" ") : null);
  }

  function startAwaReads(rows: QueuedImage[]) {
    for (const row of rows) {
      void readAwaNumber(row.source)
        .then((awaNumber) => {
          setImages((current) =>
            current.map((image) => {
              if (image.id !== row.id) return image;
              if (image.awaNumber.trim()) return { ...image, awaStatus: "ready" };
              return {
                ...image,
                awaNumber: awaNumber ?? "",
                awaStatus: awaNumber ? "ready" : "missing",
              };
            }),
          );
        })
        .catch((reason: unknown) => {
          const message = reason instanceof Error ? reason.message : "Could not read the AWA number.";
          setImages((current) =>
            current.map((image) =>
              image.id === row.id && image.awaStatus === "reading" ? { ...image, awaStatus: "error" } : image,
            ),
          );
          setError((current) => current ?? message);
        });
    }
  }

  function setAwaNumber(id: string, value: string) {
    setImages((current) =>
      current.map((image) => (image.id === id ? { ...image, awaNumber: value, awaStatus: "ready" } : image)),
    );
  }

  function removeImage(id: string) {
    setImages((current) => {
      const image = current.find((row) => row.id === id);
      if (image) release(image);
      return current.filter((row) => row.id !== id);
    });
  }

  function moveImage(id: string, direction: -1 | 1) {
    setImages((current) => {
      const index = current.findIndex((row) => row.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      const [row] = next.splice(index, 1);
      if (!row) return current;
      next.splice(target, 0, row);
      return next;
    });
  }

  function reorder(targetId: string) {
    if (!dragId || dragId === targetId) return;
    setImages((current) => {
      const from = current.findIndex((row) => row.id === dragId);
      const to = current.findIndex((row) => row.id === targetId);
      if (from < 0 || to < 0) return current;
      const next = [...current];
      const [row] = next.splice(from, 1);
      if (!row) return current;
      next.splice(to, 0, row);
      return next;
    });
  }

  function onDropFiles(event: DragEvent) {
    event.preventDefault();
    setDragOver(false);
    const files = [...event.dataTransfer.files];
    if (files.length) void addFiles(files);
  }

  async function download() {
    if (!images.length || busy) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await imagesToPdfBytes(images.map((image) => image.source));
      downloadPdfBytes(
        bytes,
        awaPdfFilename(
          images.map((image) => image.awaNumber),
          images.map((image) => image.name),
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not build the PDF.");
    } finally {
      setBusy(false);
    }
  }

  function clearAll() {
    for (const image of images) release(image);
    setImages([]);
    setSelectedId(null);
    setZoom(1);
    setError(null);
  }

  function selectImage(id: string) {
    setSelectedId(id);
    setZoom(1);
  }

  const selected = images.find((image) => image.id === selectedId) ?? images[0] ?? null;
  const reading = images.some((image) => image.awaStatus === "reading");
  const pdfName = awaPdfFilename(
    images.map((image) => image.awaNumber),
    images.map((image) => image.name),
  );

  return (
    <section
      className="images-pdf images-pdf-page stack"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDropFiles}
    >
      <div>
        <h1>Images to PDF</h1>
        <p className="muted">
          Drop photos of an AWA tag. Each image becomes a letter page. The PDF is named with the printed AWA number and stays on this computer.
        </p>
      </div>

      {error ? <div className="banner banner-warn">{error}</div> : null}

      <label className={`images-pdf-drop${images.length ? " is-compact" : ""}${dragOver ? " is-over" : ""}`}>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            if (files.length) void addFiles(files);
          }}
        />
        <span className="images-pdf-drop-title">Drop images here</span>
        <span className="muted small">or click to choose JPG, PNG, or WebP</span>
      </label>

      {images.length && selected ? (
        <>
          <div className="images-pdf-viewer">
            <div className="images-pdf-viewer-bar">
              <span className="images-pdf-viewer-name" title={selected.name}>
                {images.findIndex((image) => image.id === selected.id) + 1}.{" "}
                {selected.awaNumber.trim() ? `AWA ${selected.awaNumber.trim()}` : selected.name}
              </span>
              <div className="images-pdf-zoom" role="group" aria-label="Preview zoom">
                <button type="button" className={zoom === 1 ? "is-selected" : ""} onClick={() => setZoom(1)}>
                  Fit
                </button>
                <button type="button" className={zoom === 2 ? "is-selected" : ""} onClick={() => setZoom(2)}>
                  2×
                </button>
                <button type="button" className={zoom === 3 ? "is-selected" : ""} onClick={() => setZoom(3)}>
                  3×
                </button>
              </div>
            </div>
            <div className={`images-pdf-stage${zoom > 1 ? " is-zoomed" : ""}`}>
              <img
                src={selected.previewUrl}
                alt={selected.name}
                style={zoom > 1 ? { width: `${zoom * 100}%` } : undefined}
              />
            </div>
            <label className="images-pdf-awa">
              <span>AWA number</span>
              <input
                value={selected.awaNumber}
                inputMode="numeric"
                autoComplete="off"
                placeholder={selected.awaStatus === "reading" ? "Reading…" : "Printed number"}
                onChange={(event) => setAwaNumber(selected.id, event.target.value)}
              />
              <span className="muted small">
                {selected.awaStatus === "reading"
                  ? "Reading the printed number on the tag."
                  : selected.awaStatus === "missing"
                    ? "No printed AWA number found. Type it to name the PDF."
                    : selected.awaStatus === "error"
                      ? "Could not read this photo. Type the number to name the PDF."
                      : `PDF file name: ${pdfName}`}
              </span>
            </label>
          </div>
          <ol className="images-pdf-list">
            {images.map((image, index) => (
              <li
                key={image.id}
                className={`images-pdf-item${dragId === image.id ? " is-dragging" : ""}${image.id === selected.id ? " is-selected" : ""}`}
                draggable
                onDragStart={(event) => {
                  setDragId(image.id);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", image.id);
                }}
                onDragOver={(event) => {
                  if (dragId) event.preventDefault();
                }}
                onDrop={(event) => {
                  if (!dragId) return;
                  event.preventDefault();
                  event.stopPropagation();
                  reorder(image.id);
                  setDragId(null);
                }}
                onDragEnd={() => setDragId(null)}
              >
                <button
                  type="button"
                  className="images-pdf-thumb"
                  aria-pressed={image.id === selected.id}
                  onClick={() => selectImage(image.id)}
                >
                  <img src={image.previewUrl} alt="" />
                  <span className="images-pdf-item-copy">
                    <span className="images-pdf-item-index">{index + 1}</span>
                    <span className="images-pdf-item-name" title={image.name}>
                      {image.awaStatus === "reading"
                        ? "Reading AWA…"
                        : image.awaNumber.trim()
                          ? `AWA ${image.awaNumber.trim()}`
                          : image.name}
                    </span>
                  </span>
                </button>
                <div className="images-pdf-item-actions">
                  <button type="button" className="btn btn-ghost btn-small" disabled={index === 0} onClick={() => moveImage(image.id, -1)}>
                    Up
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    disabled={index === images.length - 1}
                    onClick={() => moveImage(image.id, 1)}
                  >
                    Down
                  </button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => removeImage(image.id)}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <div className="row-gap wrap">
            <button type="button" className="btn btn-primary" disabled={busy || reading} onClick={() => void download()}>
              {busy ? "Building PDF…" : reading ? "Reading AWA number…" : `Download ${pdfName}`}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={clearAll}>
              Clear
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}
