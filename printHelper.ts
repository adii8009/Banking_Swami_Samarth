import jsPDF from 'jspdf';
import { toPng } from 'html-to-image';

/**
 * Returns true if running inside an embedded iframe (like preview containers)
 * where native window.print() is typically silently blocked by sandbox flags.
 */
export function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

/**
 * Attempts to open the native browser print dialog.
 * Returns true if the dialog likely opened (blocking JS execution in standalone tab),
 * or false if blocked/ignored (e.g. inside sandboxed iframe).
 */
export function tryNativePrintDialog(): boolean {
  if (isEmbeddedIframe()) {
    return false;
  }
  try {
    const t0 = performance.now();
    window.print();
    const elapsed = performance.now() - t0;
    return elapsed >= 40;
  } catch {
    return false;
  }
}

export interface ExportA4PdfOptions {
  multiPage?: boolean;
  skipNoPrint?: boolean;
  marginMm?: number;
}

/**
 * Renders an HTML element into a crisp A4 portrait PDF and triggers download.
 * Automatically slices tall content across multiple A4 pages when multiPage is true.
 */
export async function exportElementToA4Pdf(
  element: HTMLElement,
  filename: string,
  options: ExportA4PdfOptions = {}
): Promise<void> {
  const { multiPage = true, skipNoPrint = true, marginMm = 8 } = options;

  const imgData = await toPng(element, {
    quality: 0.98,
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    fontEmbedCSS: '',
    skipFonts: true,
    cacheBust: false,
    filter: node => {
      if (skipNoPrint && node instanceof HTMLElement && node.classList.contains('no-print')) {
        return false;
      }
      return true;
    }
  });

  const img = new Image();
  img.src = imgData;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load rendered image for PDF'));
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const contentWidth = pageWidth - marginMm * 2;
  const maxPrintableHeight = pageHeight - marginMm * 2;
  const totalHeightMm = (img.height * contentWidth) / img.width;

  if (!multiPage || totalHeightMm <= maxPrintableHeight) {
    const scale = Math.min(contentWidth / img.width, maxPrintableHeight / img.height);
    const drawWidth = img.width * scale;
    const drawHeight = img.height * scale;
    const xOffset = (pageWidth - drawWidth) / 2;
    pdf.addImage(imgData, 'PNG', xOffset, marginMm, drawWidth, drawHeight, undefined, 'FAST');
  } else {
    const sliceHeightPx = Math.max(10, Math.floor((maxPrintableHeight * img.width) / contentWidth));
    let offsetY = 0;
    let pageIdx = 0;

    while (offsetY < img.height) {
      const currentSlicePx = Math.min(sliceHeightPx, img.height - offsetY);
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = currentSlicePx;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(
          img,
          0,
          offsetY,
          img.width,
          currentSlicePx,
          0,
          0,
          img.width,
          currentSlicePx
        );
        const sliceData = canvas.toDataURL('image/png');
        const sliceHeightMm = (currentSlicePx * contentWidth) / img.width;
        if (pageIdx > 0) pdf.addPage();
        pdf.addImage(
          sliceData,
          'PNG',
          marginMm,
          marginMm,
          contentWidth,
          sliceHeightMm,
          undefined,
          'FAST'
        );
      }
      offsetY += currentSlicePx;
      pageIdx += 1;
    }
  }

  pdf.save(filename);
}
