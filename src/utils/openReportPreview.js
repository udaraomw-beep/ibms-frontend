import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

const PAGE_WIDTH_MM = 297;
const PAGE_HEIGHT_MM = 210;
const MARGIN_MM = 10;

const CONTENT_WIDTH_MM = PAGE_WIDTH_MM - MARGIN_MM * 2;
const CONTENT_HEIGHT_MM = PAGE_HEIGHT_MM - MARGIN_MM * 2;

const previewCss = `
  @page {
    size: A4 landscape;
    margin: 0;
  }

  * {
    box-sizing: border-box;
  }

  html, body {
    margin: 0;
    min-height: 100%;
    background: #edf1f4;
    color: #172b39;
    font-family: Arial, Helvetica, sans-serif;
  }

  .preview-toolbar {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 12px 20px;
    background: #173b59;
    color: white;
  }

  .preview-title {
    flex: 1 1 220px;
    font-weight: 700;
  }

  .preview-toolbar button {
    padding: 8px 14px;
    border: 1px solid #b6c5cf;
    border-radius: 5px;
    background: white;
    color: #173b59;
    font: inherit;
    cursor: pointer;
  }

  .preview-toolbar button:disabled {
    opacity: 0.6;
    cursor: default;
  }

  .preview-status {
    flex-basis: 100%;
    font-size: 13px;
  }

  .preview-status:empty {
    display: none;
  }

  .preview-pages {
    padding: 16px;
  }

  .preview-page {
    position: relative;
    width: min(297mm, 100%);
    aspect-ratio: 297 / 210;
    margin: 0 auto 16px;
    overflow: hidden;
    background: white;
    box-shadow: 0 1px 5px #0003;
  }

  .preview-page img {
    position: absolute;
    display: block;
    left: 3.367003367%;
    top: 4.761904762%;
    width: 93.265993266%;
    height: auto;
  }

  @media print {
    html, body {
      min-height: 0;
      background: white;
    }

    .preview-toolbar {
      display: none !important;
    }

    .preview-pages {
      display: block;
      padding: 0;
      margin: 0;
    }

    .preview-page {
      width: 297mm;
      height: 210mm;
      aspect-ratio: auto;
      margin: 0;
      box-shadow: none;
      break-inside: avoid;
      break-after: page;
    }

    .preview-page:last-child {
      break-after: auto;
    }
  }
`;

function createPreviewWindow(title) {
  const preview = window.open("", "_blank");

  if (!preview) {
    throw new Error("Allow pop-ups for IBMS, then click Preview report again.");
  }

  const doc = preview.document;
  doc.title = title;
  doc.documentElement.lang = "en";

  const style = doc.createElement("style");
  style.textContent = previewCss;
  doc.head.appendChild(style);

  const toolbar = doc.createElement("header");
  toolbar.className = "preview-toolbar";

  const heading = doc.createElement("span");
  heading.className = "preview-title";
  heading.textContent = title;
  toolbar.appendChild(heading);

  function addButton(label) {
    const button = doc.createElement("button");
    button.type = "button";
    button.textContent = label;
    toolbar.appendChild(button);
    return button;
  }

  const printButton = addButton("Print");
  const downloadButton = addButton("Download PDF");
  const closeButton = addButton("Close");

  printButton.disabled = true;
  downloadButton.disabled = true;

  const status = doc.createElement("span");
  status.className = "preview-status";
  status.setAttribute("role", "status");
  status.textContent = "Preparing A4 landscape pages…";
  toolbar.appendChild(status);

  const pages = doc.createElement("main");
  pages.className = "preview-pages";
  doc.body.replaceChildren(toolbar, pages);

  closeButton.onclick = () => preview.close();

  return { preview, pages, status, printButton, downloadButton };
}

function createReportSnapshot(source) {
  const doc = source.ownerDocument;
  const view = doc.defaultView;
  const rect = source.getBoundingClientRect();

  if (rect.width <= 0 || rect.height <= 0) {
    throw new Error("Open the report and wait for its data before previewing.");
  }

  const host = doc.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `
    position: absolute;
    left: -100000px;
    top: 0;
    margin: 0;
    padding: 0;
    border: 0;
    background: white;
    pointer-events: none;
    box-sizing: border-box;
  `;

  host.style.width = `${Math.ceil(rect.width)}px`;

  const copy = source.cloneNode(true);
  const originals = [source, ...source.querySelectorAll("*")];
  const copies = [copy, ...copy.querySelectorAll("*")];

  // Read synchronously while DailyReports.jsx still has data-preview applied.
  originals.forEach((original, index) => {
    const target = copies[index];
    const styles = view.getComputedStyle(original);

    for (const property of styles) {
      target.style.setProperty(property, styles.getPropertyValue(property));
    }

    target.style.animation = "none";
    target.style.transition = "none";

    // Preserve chart bars that intentionally clip their contents.
    // Expand scrolling areas so every day and table row is available.
    const scrollsX = /^(auto|scroll)$/.test(styles.overflowX);
    const scrollsY = /^(auto|scroll)$/.test(styles.overflowY);

    if (scrollsX || scrollsY) {
      target.style.overflow = "visible";
    }

    // A panel around a scrolling table can also have a computed pixel height.
    if (scrollsY || original.querySelector("table")) {
      target.style.height = "auto";
      target.style.maxHeight = "none";
      target.style.overflowY = "visible";
    }

    if (styles.position === "sticky") {
      target.style.position = "static";
    }

    if (original.tagName === "CANVAS") {
      target.width = original.width;
      target.height = original.height;
      target.getContext("2d")?.drawImage(original, 0, 0);
    }
  });

  copy
    .querySelectorAll("script, style, link[rel='stylesheet']")
    .forEach((element) => element.remove());

  copy.style.margin = "0";
  copy.style.height = "auto";
  copy.style.maxHeight = "none";
  copy.style.overflow = "visible";
  copy.style.boxSizing = "border-box";
  copy.style.width = `${Math.ceil(rect.width)}px`;

  host.appendChild(copy);
  doc.body.appendChild(host);
  return host;
}

function measureReport(host) {
  const base = host.getBoundingClientRect();
  let right = base.left + host.scrollWidth;
  let bottom = base.top + host.scrollHeight;

  for (const element of host.querySelectorAll("*")) {
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;

    right = Math.max(right, rect.right);
    bottom = Math.max(bottom, rect.bottom);
  }

  // A wide chart or table determines the scale for the entire report.
  return {
    width: Math.ceil(right - base.left),
    height: Math.ceil(bottom - base.top),
  };
}

function getPageSlices(host, width, height) {
  const pageHeight = Math.max(
    1,
    Math.floor((width * CONTENT_HEIGHT_MM) / CONTENT_WIDTH_MM),
  );

  const top = host.getBoundingClientRect().top;

  // Keep ordinary table rows together. Also keep a chart together when
  // its chart container is identified and fits on a single page.
  const blocks = Array.from(
    host.querySelectorAll("tr, figure, svg, canvas, ol[aria-label]"),
    (element) => {
      const rect = element.getBoundingClientRect();

      return {
        start: Math.floor(rect.top - top),
        end: Math.ceil(rect.bottom - top),
      };
    },
  ).filter((block) => block.end > block.start);

  const slices = [];
  let start = 0;

  while (start < height) {
    let end = Math.min(start + pageHeight, height);

    if (end < height) {
      for (const block of blocks) {
        if (
          block.start > start &&
          block.start < end &&
          block.end > end &&
          block.end - block.start <= pageHeight
        ) {
          end = block.start;
        }
      }
    }

    slices.push({ start, height: end - start });
    start = end;
  }

  return slices;
}

async function renderPreview(host, controls, title) {
  const { preview, pages, status, printButton, downloadButton } = controls;
  const doc = host.ownerDocument;
  const images = [];

  try {
    await doc.fonts.ready;
    if (preview.closed) return;

    const { width, height } = measureReport(host);
    const slices = getPageSlices(host, width, height);

    // Give html2canvas a white capture area covering the widest descendant.
    host.style.width = `${width}px`;
    host.style.height = `${height}px`;

    for (let index = 0; index < slices.length; index += 1) {
      if (preview.closed) return;

      const slice = slices[index];
      status.textContent = `Preparing page ${index + 1} of ${slices.length}…`;

      const canvas = await html2canvas(host, {
        backgroundColor: "#ffffff",
        scale: 1.5,
        logging: false,
        useCORS: true,
        x: 0,
        y: slice.start,
        width,
        height: slice.height,
        windowWidth: doc.documentElement.clientWidth,
        windowHeight: doc.documentElement.clientHeight,
      });

      if (preview.closed) return;

      const imageUrl = canvas.toDataURL("image/png");
      canvas.width = 0;
      canvas.height = 0;

      const page = preview.document.createElement("section");
      page.className = "preview-page";
      page.setAttribute("aria-label", `Page ${index + 1}`);

      const image = preview.document.createElement("img");
      image.alt = `${title}, page ${index + 1}`;
      image.src = imageUrl;
      page.appendChild(image);
      pages.appendChild(page);

      await image.decode();

      images.push({
        url: imageUrl,
        heightMm: (slice.height / width) * CONTENT_WIDTH_MM,
      });
    }

    if (preview.closed) return;

    status.textContent = `${images.length} ${images.length === 1 ? "page" : "pages"} · A4 landscape`;

    printButton.onclick = () => {
      preview.focus();
      preview.print();
    };

    downloadButton.onclick = () => {
      downloadButton.disabled = true;

      try {
        const pdf = new jsPDF({
          orientation: "landscape",
          unit: "mm",
          format: "a4",
          compress: true,
        });

        pdf.setProperties({ title });

        images.forEach((image, index) => {
          if (index > 0) pdf.addPage();

          pdf.addImage(
            image.url,
            "PNG",
            MARGIN_MM,
            MARGIN_MM,
            CONTENT_WIDTH_MM,
            image.heightMm,
          );
        });

        const filename = title.replace(/[\\/:*?"<>|]/g, "-").trim();
        pdf.save(`${filename || "IBMS report"}.pdf`);
        status.textContent = "PDF download started.";
      } catch (error) {
        status.textContent = error.message || "Could not download the PDF.";
      } finally {
        downloadButton.disabled = false;
      }
    };

    printButton.disabled = false;
    downloadButton.disabled = false;
  } catch (error) {
    if (!preview.closed) {
      pages.replaceChildren();
      status.textContent =
        error.message || "Could not prepare the report pages. Close and retry.";
    }
  } finally {
    host.remove();
  }
}

export default function openReportPreview(source, title = "IBMS report") {
  if (!source || !source.textContent.trim()) {
    throw new Error("Open a report with data before selecting Preview.");
  }

  // Open on the user's click. Only the toolbar's Print button opens
  // the browser's printer dialog.
  const controls = createPreviewWindow(title);

  try {
    const host = createReportSnapshot(source);
    void renderPreview(host, controls, title);
  } catch (error) {
    controls.preview.close();
    throw error;
  }
}
