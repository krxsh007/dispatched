import { toPng } from "html-to-image";
import JSZip from "jszip";

function triggerDownload(url: string, filename: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = /data:([^;]+)/.exec(header || "");
  const mime = mimeMatch?.[1] || "image/png";
  const binary = atob(base64 || "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function renderNodeToPngDataUrl(
  node: HTMLElement,
  width: number,
  height: number
): Promise<string> {
  return toPng(node, {
    width,
    height,
    pixelRatio: 1,
    cacheBust: true,
    skipAutoScale: true,
    style: {
      transform: "none",
      margin: "0",
    },
  });
}

export async function exportNodeToPng(
  node: HTMLElement,
  width: number,
  height: number,
  filename: string
): Promise<void> {
  const dataUrl = await renderNodeToPngDataUrl(node, width, height);
  triggerDownload(dataUrl, filename);
}

export async function exportSlidesToZip(
  nodes: HTMLElement[],
  width: number,
  height: number,
  zipFilename: string
): Promise<void> {
  const zip = new JSZip();

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (!node) continue;
    const dataUrl = await renderNodeToPngDataUrl(node, width, height);
    zip.file(`slide-${String(i + 1).padStart(2, "0")}.png`, dataUrlToBlob(dataUrl));
  }

  const blob = await zip.generateAsync({ type: "blob" });
  const objectUrl = URL.createObjectURL(blob);
  try {
    triggerDownload(objectUrl, zipFilename);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  }
}
