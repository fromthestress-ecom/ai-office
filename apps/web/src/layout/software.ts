import { assemble } from "./assemble";
import type { Layout } from "./types";

const Z0 = -9.8;
const MEET = { x: 6.2, z: 6.8, w: 5.2, d: 4.0 };
const CEO = { x: -11.6, z: -7.6, w: 5.2, d: 4.2 };
const SERVER = { x: 12.9, z: -7.6, w: 3.2, d: 4.2 };
const PANTRY = { x: -3.2, z: 8.5, w: 5.4, d: 3.8 };

/** Văn phòng công ty phần mềm: bố cục vẽ tay ban đầu, giữ nguyên toạ độ. */
export const SOFTWARE_PRESET: Layout = assemble({
  bounds: { x0: -14.5, x1: 14.5, z0: Z0, z1: 10.8 },
  entrance: { x: -9.3, w: 2.4 },
  zones: [
    { rect: { x: -9.5, z: 2.5, w: 5.5, d: 15 }, color: "#cdbfa6", label: "Lễ tân · Điều hành", deptId: "exec" },
    { rect: { x: -4, z: -2, w: 5, d: 8 }, color: "#b5c6dc", label: "Delivery", deptId: "delivery" },
    { rect: { x: 1, z: -4.3, w: 5, d: 4.6 }, color: "#cdbce0", label: "Design", deptId: "design" },
    { rect: { x: 8.1, z: -0.7, w: 7.9, d: 10.7 }, color: "#a9d0c8", label: "Engineering", deptId: "engineering" },
    { rect: { x: 10.5, z: 5.5, w: 3.2, d: 1.5 }, color: "#a9d0c8" },
    { rect: { x: 1, z: 4.6, w: 5, d: 3.6 }, color: "#e8d9a8", label: "QA Lab", deptId: "qa" },
    { rect: PANTRY, color: "#dedad2", label: "Pantry" },
    { rect: MEET, color: "#7d8798", label: "Phòng họp" },
    { rect: CEO, color: "#54607a", label: "Phòng CEO" },
    { rect: SERVER, color: "#3a404c", label: "Server" },
  ],
  desks: {
    receptionist: { x: -9, z: 6.2, rot: Math.PI },
    coo: { x: -9, z: -1, rot: 0 },
    pm: { x: -4, z: -4, rot: 0 }, ba: { x: -4, z: 0, rot: 0 },
    designer: { x: 1, z: -4, rot: 0 },
    tech_lead: { x: 6, z: -4, rot: 0 }, frontend: { x: 6, z: 0, rot: 0 }, backend: { x: 10, z: 0, rot: 0 },
    qa: { x: 1, z: 4, rot: 0 }, devops: { x: 10, z: 4, rot: 0 },
  },
  rooms: [
    { kind: "ceo", ...CEO },
    { kind: "server", ...SERVER },
    { kind: "meeting", ...MEET },
    { kind: "lounge", x: 1.5, z: 0.6, w: 4.6, d: 3.4 },
    { kind: "pantry", ...PANTRY },
    { kind: "lobby", x: -9, z: 7.3, w: 5.5, d: 4.4 },
  ],
  decor: [
    { kind: "bookshelf", p: [-14.2, 0, -3], rot: Math.PI / 2, w: 3, h: 2.1 },
    { kind: "bookshelf", p: [-14.2, 0, 3], rot: Math.PI / 2, w: 3, h: 2.1 },
    { kind: "whiteboard", p: [-4, 1.75, Z0 + 0.2], w: 2.6 },
    { kind: "tv", p: [1, 1.8, Z0 + 0.2], screen: "design", w: 1.6 },
    { kind: "poster", p: [-8.2, 1.9, Z0 + 0.2], n: 2 },
    { kind: "poster", p: [5.6, 1.9, Z0 + 0.2], n: 3, w: 0.6 },
    { kind: "poster", p: [-14.3, 1.9, 0], n: 4, w: 0.8 },
    { kind: "plant", p: [-6.6, 0, -5.2], size: 1.2, tall: true },
    { kind: "plant", p: [3.8, 0, -5.4], size: 1.1 },
    { kind: "plant", p: [4.1, 0, 3.4], size: 1.3, tall: true },
    { kind: "plant", p: [13.5, 0, 2.2], size: 1.4, tall: true },
    { kind: "plant", p: [13.5, 0, 9.9], size: 1.2 },
    { kind: "plant", p: [-0.6, 0, 3.2], size: 1.0 },
    { kind: "plant", p: [-6.4, 0, 3.4], size: 1.0 },
    { kind: "floorlamp", p: [3.9, 0, -5.4] },
  ],
  zoneLights: [
    { p: [-9.5, 3.0, 1.5], c: "#ffe2b8", i: 15 },   // lễ tân + COO
    { p: [-4, 3.0, -2], c: "#ffeccc", i: 15 },      // delivery
    { p: [1, 3.0, -4.2], c: "#ffeccc", i: 13 },     // design
    { p: [1, 3.0, 4.6], c: "#fff0d0", i: 12 },      // QA
    { p: [7, 3.0, -3], c: "#fff0d8", i: 15 },       // engineering
    { p: [9, 3.0, 2.5], c: "#fff0d8", i: 14 },
  ],
  extraPois: [
    { name: "cửa sổ", x: -1.0, z: -8.7, face: Math.PI },
    { name: "bảng sprint", x: -4.0, z: -8.6, face: Math.PI },
    { name: "cây xanh", x: 13.0, z: 2.2, face: Math.PI / 2 },
  ],
});
