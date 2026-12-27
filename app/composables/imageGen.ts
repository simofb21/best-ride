import type { ActivitySummary } from "~~/shared/types/activity";

export type Point = [number, number] | { lat: number; lng: number };
type Metric = { key: string; value: string; unit: string; label: string };

export function socialMetrics(a: ActivitySummary, locale: string, t: (key: string) => string) {
  const values: Metric[] = [];
  function add(key: string, n: number, unit: string, decimals = 0) {
    if (!Number.isFinite(n) || n < 0 || (!n && ["avgPower", "avgHeartRate"].includes(key))) return;
    const value = key === "duration"
      ? [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
          .map(v => String(v).padStart(2, "0")).join(":")
      : n.toLocaleString(locale, { maximumFractionDigits: decimals });
    values.push({ key, value, unit, label: t("activity.stats." + key) });
  }
  add("distance", a.distance, "km", 2);
  add("avgSpeed", a.average_speed, "km/h", 2);
  add("avgPower", a.average_watts, "W");
  add("duration", Math.round(a.duration ?? NaN), "");
  add("elevationGain", a.elevation_gain, "m");
  add("avgHeartRate", a.average_heartrate, "bpm");
  return values;
}

export function projectTrack(track: Point[] = []) {
  const points = track.map(p => Array.isArray(p) ? { lat: p[0], lng: p[1] } : p)
    .filter(p => Number.isFinite(p?.lat) && Number.isFinite(p?.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180);
  if (points.length < 2) return [];
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const { lat, lng } of points) {
    west = Math.min(west, lng);
    east = Math.max(east, lng);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  if (west === east && north === south) return [];
  const aspect = Math.cos((north + south) * Math.PI / 360);
  return points.map(({ lat, lng }) => ({
    x: (lng - (west + east) / 2) * aspect,
    y: (north + south) / 2 - lat,
  }));
}

export async function generateSocialImage(title: string, route: ReturnType<typeof projectTrack>, stats: Metric[]) {
  const logo = new Image();
  logo.src = "/logo.png";
  await logo.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const c = canvas.getContext("2d")!;
  const green = "#4ade80";
  const bg = c.createRadialGradient(520, 740, 0, 520, 740, 1040);
  bg.addColorStop(0, "#10492f");
  bg.addColorStop(1, "#040b08");
  c.fillStyle = bg;
  c.fillRect(0, 0, 1080, 1920);
  c.fillStyle = "#83ffb42b";
  for (let x = 28; x < 1080; x += 32)
    for (let y = 16; y < 1920; y += 32) c.fillRect(x, y, 2, 2);

  // Retain the white crest and wordmark over the gradient.
  const stamp = document.createElement("canvas");
  stamp.width = 218;
  stamp.height = 190;
  const ink = stamp.getContext("2d")!;
  ink.drawImage(logo, 195, 0, 585, 510, 0, 0, 218, 190);
  const mark = ink.getImageData(0, 0, 218, 190);
  for (let i = 0; i < mark.data.length; i += 4) {
    mark.data[i + 3] = (mark.data[i]! - 35) * 255 / 220;
    mark.data.fill(255, i, i + 3);
  }
  ink.putImageData(mark, 0, 0);
  c.drawImage(stamp, 431, 94);

  c.textAlign = "center";
  c.fillStyle = "white";
  c.font = title.length > 65 ? "800 42px system-ui" : "800 72px system-ui";
  const lines = [""];
  for (const char of title.trim().split(/(\s+)/)) {
    const last = lines.length - 1;
    if (lines[last] && c.measureText(lines[last] + char).width > 940) lines.push(char.trim());
    else lines[last] += char;
  }
  lines.slice(0, 3).forEach((line, i) =>
    c.fillText(line + (i === 2 && lines.length > 3 ? "…" : ""), 540, 380 + i * 80, 940));

  const top = title ? 350 + Math.min(lines.length, 3) * 80 : 340;
  const rows = Math.ceil(stats.length / 2);
  const height = route.length ? 220 : Math.min(380, (1740 - top) / Math.max(rows, 1));
  const bottom = route.length ? 1740 - rows * height : (top + 1740 - rows * height) / 2;
  if (route.length) {
    let radiusX = 0, radiusY = 0;
    for (const p of route) {
      radiusX = Math.max(radiusX, Math.abs(p.x));
      radiusY = Math.max(radiusY, Math.abs(p.y));
    }
    const scale = Math.min(415 / radiusX, ((bottom - top) / 2 - 70) / radiusY);
    const mid = (top + bottom) / 2;
    c.lineJoin = c.lineCap = "round";
    c.beginPath();
    for (const p of route) c.lineTo(540 + p.x * scale, mid + p.y * scale);
    c.shadowColor = green;
    c.shadowBlur = 32;
    c.lineWidth = 15;
    c.strokeStyle = "#22c55e";
    c.stroke();
    c.shadowBlur = 0;
    c.lineWidth = 6;
    c.strokeStyle = "#d1ffe1";
    c.stroke();
    for (const p of [route[0]!, route.at(-1)!]) {
      c.beginPath();
      c.arc(540 + p.x * scale, mid + p.y * scale, 15, 0, Math.PI * 2);
      c.fillStyle = "#07140d";
      c.fill();
      c.stroke();
    }
  }

  if (!route.length) {
    // Decorative speed lines for indoor rides and private routes.
    c.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      c.beginPath();
      c.moveTo(0, 670 + i * 36);
      c.bezierCurveTo(470, 450 + i * 52, 620, 1530 - i * 39, 1080, 1290 - i * 36);
      c.strokeStyle = "rgba(74,222,128,0.22)";
      c.stroke();
    }
  }

  stats.forEach(({ label, value, unit }, i) => {
    const wide = i === stats.length - 1 && i % 2 === 0;
    const x = wide ? 540 : 300 + 480 * (i % 2);
    const y = bottom + height * (Math.floor(i / 2) + 0.5);
    const w = wide ? 940 : 460;
    c.beginPath();
    c.roundRect(x - w / 2, y - height / 2 + 10, w, height - 20, 32);
    c.fillStyle = "#0d2019ed";
    c.fill();
    c.strokeStyle = "#29513d";
    c.lineWidth = 2;
    c.stroke();
    c.font = "600 30px system-ui";
    c.fillStyle = green;
    c.fillText(label.toUpperCase(), x, y - 30, w - 48);
    c.font = "800 77px system-ui";
    c.fillStyle = "white";
    c.fillText(value + (unit ? " " + unit : ""), x, y + 58, w - 52);
  });
  c.fillStyle = green;
  c.font = "bold 28px monospace";
  c.fillText("B E S T   /   R I D E", 540, 1820);
  return canvasBlob(canvas);
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG encoding failed"))));
}

export function downloadImage(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.download = name;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

export async function exportCoach(layout: HTMLElement, title: string, format: "pdf" | "png") {
  const { default: capture } = await import("html2canvas");
  const name = title.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "Best-Ride";
  const width = 1120;
  let sections: number[] = [];
  let breaks: number[] = [];
  await document.fonts.ready;
  const options: NonNullable<Parameters<typeof capture>[1]> = {
    scale: 2,
    windowWidth: 1280,
    logging: false,
    ignoreElements: el => el.hasAttribute("data-export-ignore"),
    onclone(doc, root) {
      const css = doc.createElement("style");
      css.textContent = `
        .activity-info-page { width: ${width}px!important; max-width: none!important;
          background: white; color:#087447; --bg:white; --surface:#f3f9f5; --text:#004e22;
          --text-muted:#415649; --border:#d7e6dd; --accent-strong:#087447 }
        .activity-info-page * { transition:none!important; animation:none!important }
        .activity-layout { grid-template-areas:"general other" "ai ai" "records records"
          "curve curve" "zones zones" "laps laps"!important }
        .slot-ai:not(:has(.report)), .activity-layout > div:empty {display:none!important}
        .table-scroll,.labels-scroll,.panel-body {max-height:none!important; overflow:visible!important}
        .page-title {overflow-wrap:anywhere}
      `;
      doc.head.append(css);
      root.querySelector(".page-title")?.insertAdjacentText("beforebegin", "BEST RIDE");
      const box = root.getBoundingClientRect();
      // Keep within mobile canvas limits even with long lap lists.
      options.scale = Math.min(2, 16000 / box.height, Math.sqrt(15000000 / (width * box.height)));
      function positions(selector: string) {
        return Array.from(root.querySelectorAll(selector), el =>
          Math.floor((el.getBoundingClientRect().top - box.top) * options.scale!))
          .filter(y => y > 0).sort((a, b) => a - b);
      }
      sections = positions(".panel");
      breaks = positions("tr,.record-item,.report section,.report li,.report p,.zone-bar-row,.panel");
    },
  };
  const canvas = await capture(layout.parentElement!, options);
  if (format === "png") return downloadImage(await canvasBlob(canvas), name + ".png");

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF("p", "mm", "a4");
  const capacity = Math.floor(canvas.width * 277 / 190);
  for (let start = 0; start < canvas.height;) {
    const limit = start + capacity;
    const end = limit >= canvas.height ? canvas.height :
      sections.filter(y => y > start + capacity * 0.65 && y <= limit).at(-1) ??
      breaks.filter(y => y > start + capacity * 0.4 && y <= limit).at(-1) ?? limit;
    const slice = document.createElement("canvas");
    slice.width = canvas.width;
    slice.height = end - start;
    slice.getContext("2d")!.drawImage(canvas, 0, -start);
    if (start) pdf.addPage();
    pdf.addImage(slice.toDataURL("image/jpeg", 0.94), "JPEG", 10, 10, 190, 190 * slice.height / slice.width);
    start = end;
  }
  pdf.save(name + ".pdf");
}
