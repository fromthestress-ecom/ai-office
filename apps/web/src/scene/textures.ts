import type { ScreenKind } from "@ai-office/shared";
import * as THREE from "three";

/** Texture sinh bằng canvas (không tải file ngoài). Mỗi texture được cache theo khoá. */
const cache = new Map<string, THREE.CanvasTexture>();

function rng(seed: number) {
  return () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

export function make(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = true): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, light: number, dark: number, seed = 1) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const v = r() > 0.5;
    g.fillStyle = v ? `rgba(255,255,255,${light * r()})` : `rgba(0,0,0,${dark * r()})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

/** Sàn gỗ ghép thanh. */
export const woodFloor = () => make("wood", 512, 512, (g, w, h) => {
  const r = rng(11), cols = ["#b98a5e", "#a97a50", "#c49669", "#b08052", "#bf9166"];
  const pw = w / 8, ph = h / 4;
  for (let y = 0; y < 4; y++) for (let x = -1; x < 8; x++) {
    const off = (y % 2) * pw * 0.5 + (y % 3) * pw * 0.2;
    g.fillStyle = cols[Math.floor(r() * cols.length)]!;
    g.fillRect(x * pw + off, y * ph, pw, ph);
    g.strokeStyle = "rgba(60,35,15,0.55)"; g.lineWidth = 2;
    g.strokeRect(x * pw + off, y * ph, pw, ph);
    for (let k = 0; k < 6; k++) { g.strokeStyle = `rgba(80,50,25,${0.08 + r() * 0.1})`; g.lineWidth = 1; g.beginPath(); const yy = y * ph + r() * ph; g.moveTo(x * pw + off, yy); g.lineTo(x * pw + off + pw, yy + (r() - 0.5) * 3); g.stroke(); }
  }
});

/** Thảm văn phòng (theo màu khu vực). */
export const carpet = (color: string) => make("carpet" + color, 256, 256, (g, w, h) => {
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 5000, 0.18, 0.18, 5);
  g.strokeStyle = "rgba(0,0,0,0.08)"; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
});

export const concrete = (base = "#cfd3d6") => make("concrete" + base, 256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 4000, 0.25, 0.2, 3);
  g.strokeStyle = "rgba(0,0,0,0.18)"; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
  g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
});

export const asphalt = () => make("asphalt", 256, 256, (g, w, h) => {
  g.fillStyle = "#34373d"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 9000, 0.22, 0.3, 9);
});

export const grass = () => make("grass", 256, 256, (g, w, h) => {
  g.fillStyle = "#5f8f4a"; g.fillRect(0, 0, w, h);
  const r = rng(21);
  for (let i = 0; i < 3500; i++) { g.fillStyle = `hsla(${90 + r() * 30},45%,${30 + r() * 25}%,0.5)`; g.fillRect(r() * w, r() * h, 2, 4 + r() * 4); }
});

/** Vạch đường: dọc theo trục u của texture (một chu kỳ vạch đứt). */
export const laneMarks = () => make("lane", 256, 256, (g, w, h) => {
  g.fillStyle = "#34373d"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 9000, 0.22, 0.3, 9);
  g.fillStyle = "#f2c230"; g.fillRect(0, h / 2 - 3, w * 0.5, 2); g.fillRect(0, h / 2 + 2, w * 0.5, 2);
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.fillRect(0, 6, w, 3); g.fillRect(0, h - 9, w, 3);
});

/** Giao lộ với vạch qua đường 4 phía. */
export const intersection = () => make("xing", 512, 512, (g, w, h) => {
  g.fillStyle = "#34373d"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 14000, 0.22, 0.3, 4);
  g.fillStyle = "rgba(255,255,255,0.9)";
  const s = 14, gap = 12;
  for (let i = 60; i < w - 60; i += s + gap) {
    g.fillRect(i, 14, s, 52); g.fillRect(i, h - 66, s, 52);
    g.fillRect(14, i, 52, s); g.fillRect(w - 66, i, 52, s);
  }
}, false);

export type FacadeKind = "glass" | "stone" | "brick";
const FACADE = {
  glass: { wall: "#7c8fa3", frame: "#3d4a58", win: ["#7fb2dc", "#5f93c0", "#9cc7e8", "#6b9fc9"] },
  stone: { wall: "#d6d0c4", frame: "#9b9588", win: ["#4d6177", "#3e5368", "#566b82", "#44586d"] },
  brick: { wall: "#a9604a", frame: "#6f3d2f", win: ["#3d4b5a", "#33414f", "#475768", "#3a4856"] },
} as const;

/** Mặt tiền 8 nhịp × 8 tầng; map = ban ngày, emissive = cửa sổ bật đèn ban đêm. */
export function facade(kind: FacadeKind) {
  const P = FACADE[kind], cell = 64;
  const map = make("facade-" + kind, 512, 512, (g, w, h) => {
    const r = rng(kind.length * 7);
    g.fillStyle = P.wall; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const px = x * cell, py = y * cell;
      const pad = kind === "glass" ? 3 : 12, top = kind === "glass" ? 3 : 10;
      g.fillStyle = P.frame; g.fillRect(px + pad - 2, py + top - 2, cell - 2 * pad + 4, cell - top - pad + 4);
      const grd = g.createLinearGradient(px, py, px + cell, py + cell);
      const c = P.win[Math.floor(r() * P.win.length)]!;
      grd.addColorStop(0, c); grd.addColorStop(1, kind === "glass" ? "#a8d2ee" : c);
      g.fillStyle = grd; g.fillRect(px + pad, py + top, cell - 2 * pad, cell - top - pad);
      g.fillStyle = "rgba(255,255,255,0.18)";
      g.fillRect(px + pad, py + top, (cell - 2 * pad) * 0.35, cell - top - pad);
      if (kind !== "glass") { g.fillStyle = P.frame; g.fillRect(px + cell / 2 - 1, py + top, 2, cell - top - pad); }
    }
    speckle(g, w, h, 2500, 0.08, 0.1, 2);
  });
  const emissive = make("facade-lit-" + kind, 512, 512, (g, w, h) => {
    const r = rng(kind.length * 13);
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      if (r() > 0.42) continue;
      const pad = kind === "glass" ? 3 : 12, top = kind === "glass" ? 3 : 10;
      g.fillStyle = ["#ffd88a", "#ffe9b0", "#ffc870", "#bfe3ff"][Math.floor(r() * 4)]!;
      g.fillRect(x * cell + pad, y * cell + top, cell - 2 * pad, cell - top - pad);
    }
  });
  return { map, emissive };
}

export const roofTex = () => make("roof", 128, 128, (g, w, h) => {
  g.fillStyle = "#6e7378"; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, 0.2, 0.25, 8);
});

export type { ScreenKind } from "@ai-office/shared";
/** Nội dung màn hình dài 256×640 — cuộn bằng offset khi nhân viên đang gõ. */
export const screenTex = (kind: ScreenKind) => make("screen-" + kind, 256, 640, (g, w, h) => {
  const r = rng(kind.length * 31 + 5);
  const bg = { code: "#1e2230", design: "#f3f4f8", doc: "#fbfbfd", kanban: "#eef1f6", terminal: "#0c120e", chart: "#fdfdff", mail: "#f6f7fb" }[kind];
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (kind === "code") {
    const cols = ["#7ec8ff", "#f6a1d1", "#a5e075", "#ffd479", "#c3a6ff", "#9aa5b8"];
    for (let y = 8; y < h; y += 11) {
      let x = 10 + Math.floor(r() * 4) * 12;
      const n = 2 + Math.floor(r() * 4);
      for (let k = 0; k < n; k++) { const len = 14 + r() * 50; g.fillStyle = cols[Math.floor(r() * cols.length)]!; g.fillRect(x, y, len, 5); x += len + 6; }
    }
  } else if (kind === "terminal") {
    g.fillStyle = "#53e08a";
    for (let y = 8; y < h; y += 11) { g.globalAlpha = 0.55 + r() * 0.45; g.fillRect(8, y, 20 + r() * 190, 4); }
    g.globalAlpha = 1;
  } else if (kind === "design") {
    for (let y = 0; y < h; y += 160) {
      g.fillStyle = "#e5e8f2"; g.fillRect(0, y, w, 28);
      g.fillStyle = "#5b6cff"; g.fillRect(14, y + 6, 40, 16);
      g.fillStyle = ["#ffb86b", "#7ee0c3", "#ff8fb1"][Math.floor(r() * 3)]!; g.fillRect(14, y + 40, w - 28, 62);
      for (let i = 0; i < 3; i++) { g.fillStyle = "#cdd3e4"; g.fillRect(14 + i * 78, y + 112, 68, 36); }
    }
  } else if (kind === "doc") {
    for (let y = 14; y < h; y += 9) { g.fillStyle = y % 90 < 14 ? "#222" : "#b5bbc9"; g.fillRect(16, y, y % 90 < 14 ? 110 : 60 + r() * 150, y % 90 < 14 ? 6 : 3); }
  } else if (kind === "kanban") {
    ["#ffffff"].forEach(() => 0);
    for (let c = 0; c < 3; c++) {
      g.fillStyle = "#dfe4ee"; g.fillRect(8 + c * 82, 8, 76, h - 16);
      for (let y = 20; y < h - 30; y += 44) { g.fillStyle = "#fff"; g.fillRect(12 + c * 82, y, 68, 36); g.fillStyle = ["#6c8ef5", "#4ecdc4", "#ffb347", "#ef6f6c"][Math.floor(r() * 4)]!; g.fillRect(12 + c * 82, y, 4, 36); }
    }
  } else if (kind === "chart") {
    for (let y = 0; y < h; y += 160) {
      g.fillStyle = "#4f7cff";
      for (let i = 0; i < 8; i++) { const bh = 20 + r() * 90; g.fillRect(16 + i * 28, y + 150 - bh, 18, bh); }
    }
  } else {
    for (let y = 10; y < h; y += 26) { g.fillStyle = "#dfe3ee"; g.fillRect(10, y, w - 20, 20); g.fillStyle = "#8a93a8"; g.fillRect(16, y + 6, 50, 4); g.fillStyle = "#c2c8d8"; g.fillRect(74, y + 6, 100 + r() * 60, 4); }
  }
});

/** Bảng Kanban treo tường. */
export const whiteboardTex = () => make("whiteboard", 512, 256, (g, w, h) => {
  g.fillStyle = "#fafbfc"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#33415c"; g.font = "bold 20px system-ui"; g.fillText("SPRINT BOARD", 16, 30);
  const heads = ["TO DO", "DOING", "REVIEW", "DONE"], cols = ["#9aa5b8", "#4f7cff", "#f2a33a", "#3cc08a"], r = rng(4);
  heads.forEach((t, i) => {
    const x = 14 + i * 122;
    g.fillStyle = cols[i]!; g.fillRect(x, 46, 110, 4);
    g.fillStyle = "#566"; g.font = "bold 12px system-ui"; g.fillText(t, x, 70);
    for (let k = 0; k < 2 + Math.floor(r() * 3); k++) {
      g.fillStyle = ["#fff3a8", "#ffd3e0", "#c8f1d9", "#cfe3ff"][Math.floor(r() * 4)]!; g.fillRect(x, 82 + k * 44, 104, 36);
      g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(x + 8, 94 + k * 44, 70, 3); g.fillRect(x + 8, 104 + k * 44, 48, 3);
    }
  });
}, false);

export const logoTex = () => make("logo", 512, 128, (g, w, h) => {
  g.fillStyle = "#12182b"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#4f7cff"; g.beginPath(); g.arc(70, 64, 34, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#fff"; g.font = "bold 40px system-ui"; g.textBaseline = "middle"; g.fillText("AI", 52, 66);
  g.font = "bold 46px system-ui"; g.fillText("Vina Software House", 130, 66);
}, false);

export const serverTex = () => make("server", 128, 256, (g, w, h) => {
  g.fillStyle = "#1b1f27"; g.fillRect(0, 0, w, h);
  const r = rng(6);
  for (let y = 8; y < h - 8; y += 20) {
    g.fillStyle = "#2b313d"; g.fillRect(6, y, w - 12, 16);
    for (let x = 14; x < 60; x += 8) { g.fillStyle = ["#3cff7a", "#3cff7a", "#ffb23c", "#35c4ff"][Math.floor(r() * 4)]!; g.fillRect(x, y + 6, 4, 4); }
    g.fillStyle = "#12151b"; for (let x = 70; x < w - 10; x += 6) g.fillRect(x, y + 3, 3, 10);
  }
}, false);

export const bookshelfTex = () => make("books", 256, 256, (g, w, h) => {
  g.fillStyle = "#e8e2d6"; g.fillRect(0, 0, w, h);
  const r = rng(77);
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    g.fillStyle = "#6b5a46"; g.fillRect(0, y + 60, w, 4);
    let x = 6;
    while (x < w - 10) {
      const bw = 7 + r() * 9, bh = 36 + r() * 22;
      g.fillStyle = `hsl(${Math.floor(r() * 360)},${35 + r() * 35}%,${38 + r() * 25}%)`;
      g.fillRect(x, y + 60 - bh, bw, bh);
      g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(x + 1, y + 60 - bh + 6, bw - 2, 2);
      x += bw + 1;
      if (r() > 0.93) x += 22;
    }
  }
}, false);

export const posterTex = (n: number) => make("poster" + n, 128, 160, (g, w, h) => {
  const r = rng(n * 17 + 3);
  g.fillStyle = ["#f4efe6", "#1f2a44", "#f2c9a0", "#d9ecf2"][n % 4]!; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = `hsl(${Math.floor(r() * 360)},60%,60%)`;
    if (r() > 0.5) { g.beginPath(); g.arc(r() * w, r() * h, 14 + r() * 28, 0, 7); g.fill(); } else g.fillRect(r() * w * 0.7, r() * h * 0.7, 20 + r() * 50, 20 + r() * 50);
  }
}, false);

export const rugTex = (c1: string, c2: string) => make("rug" + c1 + c2, 256, 256, (g, w, h) => {
  g.fillStyle = c1; g.fillRect(0, 0, w, h);
  g.strokeStyle = c2; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
  g.lineWidth = 2; g.strokeRect(30, 30, w - 60, h - 60);
  g.fillStyle = c2; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w / 2, h / 2, 12 + i * 12, 0, 7); g.globalAlpha = 0.18; g.fill(); }
  g.globalAlpha = 1; speckle(g, w, h, 3000, 0.12, 0.12, 2);
}, false);
