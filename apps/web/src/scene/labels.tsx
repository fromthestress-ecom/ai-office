import { useLayoutEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { phaseLabel, roleList, type IndustryTemplate } from "@ai-office/shared";
import type { Layout } from "../layout";
import { IDLE, useOffice } from "../store";
import { useUi } from "../ui";

/**
 * Nhãn 3D (tên khu vực, giai đoạn, thẻ tên + bong bóng thoại) vẽ bằng MỘT lớp DOM phủ lên canvas,
 * thay cho mỗi nhãn một drei <Html> (mỗi cái là một React root riêng: tốn kém và gây cảnh báo
 * "synchronously unmount a root" khi gỡ/dựng lại văn phòng).
 *  - anchors: vị trí thế giới của từng nhãn (nhân vật cập nhật mỗi frame, nhãn tĩnh đặt một lần).
 *  - <LabelProjector/> (trong Canvas): chiếu anchor → toạ độ màn hình, ghi thẳng vào style.
 *  - <LabelLayer/> (ngoài Canvas): React DOM thường, nội dung lấy từ store.
 */
export interface Anchor { x: number; y: number; z: number; /** như drei distanceFactor */ df?: number; layer: number }
export const anchors = new Map<string, Anchor>();
const els = new Map<string, HTMLElement>();
const bind = (key: string) => (el: HTMLElement | null) => { if (el) els.set(key, el); else els.delete(key); };

export function LabelProjector() {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const k = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    for (const [key, el] of els) {
      const a = anchors.get(key);
      if (!a) { el.style.visibility = "hidden"; continue; }
      v.set(a.x, a.y, a.z);
      const dist = v.distanceTo(cam.position);
      v.project(cam);
      if (v.z > 1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3) { el.style.visibility = "hidden"; continue; }
      const x = ((v.x + 1) / 2) * size.width, y = ((1 - v.y) / 2) * size.height;
      const s = a.df ? a.df / (k * dist) : 1;
      el.style.visibility = "visible";
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) scale(${s.toFixed(3)})`;
      el.style.zIndex = String(a.layer * 100000 + Math.max(0, Math.round(99999 - dist * 100)));
    }
  });
  return null;
}

const OVERLAY: React.CSSProperties = { position: "fixed", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 0 };
const ITEM: React.CSSProperties = { position: "absolute", left: 0, top: 0, visibility: "hidden", willChange: "transform" };

export function LabelLayer({ template, layout }: { template: IndustryTemplate; layout: Layout }) {
  const tags = useUi((u) => u.tags);
  // Nhãn tĩnh: tên khu vực + banner giai đoạn.
  useLayoutEffect(() => {
    const keys: string[] = [];
    layout.zones.forEach((z, i) => {
      if (!z.label) return;
      anchors.set(`zone:${i}`, { x: z.rect.x, y: 0.22, z: z.rect.z - z.rect.d / 2 + 0.5, df: 20, layer: 0 });
      keys.push(`zone:${i}`);
    });
    const [bx, by, bz] = layout.banner;
    anchors.set("banner", { x: bx, y: by, z: bz, layer: 1 });
    keys.push("banner");
    return () => keys.forEach((k) => anchors.delete(k));
  }, [layout]);

  return (
    <div style={OVERLAY} aria-hidden>
      {tags.zones && layout.zones.map((z, i) => z.label && (
        <div key={`${template.id}:${i}`} ref={bind(`zone:${i}`)} style={ITEM}>
          <div style={{ font: "700 11px system-ui", color: "#3d4a5c", whiteSpace: "nowrap", letterSpacing: 1.2, textTransform: "uppercase", opacity: 0.75 }}>{z.label}</div>
        </div>
      ))}
      {tags.zones && <PhaseBanner template={template} />}
      {(tags.names || tags.bubbles) && roleList(template).map((r) => (
        <CharacterLabel key={`${template.id}:${r.id}`} id={r.id} name={r.name} title={r.title} color={r.color} names={tags.names} bubbles={tags.bubbles} />
      ))}
    </div>
  );
}

function PhaseBanner({ template }: { template: IndustryTemplate }) {
  const phase = useOffice((s) => s.phase);
  return (
    <div ref={bind("banner")} style={ITEM}>
      <div style={{ background: "#0b1020cc", color: "#fff", padding: "4px 12px", borderRadius: 20, font: "600 13px system-ui", whiteSpace: "nowrap" }}>
        {template.icon} Giai đoạn: {phaseLabel(template, phase)}
      </div>
    </div>
  );
}

function CharacterLabel({ id, name, title, color, names, bubbles }: { id: string; name: string; title: string; color: string; names: boolean; bubbles: boolean }) {
  const a = useOffice((x) => x.agents[id]) ?? IDLE;
  const bubble = a.bubble && a.bubble.until > Date.now() ? a.bubble.text : undefined;
  return (
    <div ref={bind(`char:${id}`)} style={ITEM}>
      <div style={{ textAlign: "center", font: "600 12px system-ui", whiteSpace: "nowrap" }}>
        {bubbles && bubble && (
          <div style={{ maxWidth: 220, whiteSpace: "normal", background: "#fff", color: "#111", padding: "4px 8px", borderRadius: 8, marginBottom: 4, boxShadow: "0 2px 8px #0003" }}>
            {bubble}
          </div>
        )}
        {bubbles && a.status === "thinking" && !bubble && <div style={{ fontSize: 16 }}>💭</div>}
        {names && (
          <div style={{ background: "#0b1020cc", color: "#fff", padding: "1px 8px", borderRadius: 10, borderBottom: `2px solid ${color}` }}>
            {name} · {title.split("/")[0]!.trim()}
          </div>
        )}
      </div>
    </div>
  );
}
