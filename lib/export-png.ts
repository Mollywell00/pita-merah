// Browser-only: turns a chart <svg> into a PNG with a title and a source line.
// CSS variables do not exist inside a standalone SVG image, so computed colors are copied inline.

const SCALE = 2; // sharp on high-density screens
const PADDING = 24;
const TITLE_SIZE = 18;
const FOOTER_SIZE = 12;
const LINE_GAP = 12;
const FONT_STACK = '"IBM Plex Sans", system-ui, sans-serif';
const STYLE_PROPS = ["fill", "stroke", "stroke-width", "opacity", "font-size", "font-weight", "font-family"];

function inlineStyles(source: Element, target: Element): void {
  const computed = getComputedStyle(source);
  const style = STYLE_PROPS.map((name) => `${name}:${computed.getPropertyValue(name)}`).join(";");
  target.setAttribute("style", style);
  for (let i = 0; i < source.children.length; i += 1) {
    inlineStyles(source.children[i], target.children[i]);
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => fail(new Error("Could not render the chart image"));
    image.src = url;
  });
}

export type PngOptions = { title: string; footer: string; background: string; textColor: string };

export async function svgToPng(svg: SVGSVGElement, options: PngOptions): Promise<Blob> {
  const { width, height } = svg.getBoundingClientRect();
  // A chart that is still drawing (globals.css: .draw-*) is finished first, so the copied styles
  // (opacity) and the image show the final chart.
  for (const animation of svg.getAnimations({ subtree: true })) animation.finish();
  const clone = svg.cloneNode(true) as SVGSVGElement;
  inlineStyles(svg, clone);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));

  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }),
  );
  try {
    const image = await loadImage(url);
    const chartTop = PADDING + TITLE_SIZE + LINE_GAP;
    const canvas = document.createElement("canvas");
    canvas.width = (width + PADDING * 2) * SCALE;
    canvas.height = (chartTop + height + LINE_GAP + FOOTER_SIZE + PADDING) * SCALE;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is not available");

    context.scale(SCALE, SCALE);
    context.fillStyle = options.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = options.textColor;
    context.textBaseline = "top";
    context.font = `600 ${TITLE_SIZE}px ${FONT_STACK}`;
    context.fillText(options.title, PADDING, PADDING, width);
    context.drawImage(image, PADDING, chartTop, width, height);
    context.font = `400 ${FOOTER_SIZE}px ${FONT_STACK}`;
    context.fillText(options.footer, PADDING, chartTop + height + LINE_GAP, width);

    return await new Promise<Blob>((done, fail) =>
      canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("PNG export failed"))), "image/png"),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
