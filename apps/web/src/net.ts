import { OfficeEvent, type CeoCommand } from "@ai-office/shared";
import { useOffice } from "./store";
import { demoCommand, startDemo } from "./demo";

/** Demo trong trình duyệt (không cần server): build với VITE_DEMO=1 hoặc mở với ?demo. */
export const DEMO = import.meta.env.VITE_DEMO === "1" || new URLSearchParams(location.search).has("demo");

let ws: WebSocket | undefined;
/** Văn phòng vừa yêu cầu tạo: chuyển sang khi server xác nhận. */
let pendingOffice = false;

/** Kết nối WebSocket, tự nối lại; Event được kiểm tra bằng schema chung trước khi vào store. */
export function connect() {
  if (DEMO) {
    useOffice.getState().setConnected(true, true);
    startDemo();
    return;
  }
  const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
  const open = () => {
    ws = new WebSocket(url);
    ws.onopen = () => useOffice.getState().setConnected(true);
    ws.onclose = () => { useOffice.getState().setConnected(false); setTimeout(open, 1500); };
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data as string);
      const st = useOffice.getState();
      if (d.kind === "hello") {
        st.setConnected(true, d.mock);
        if (d.integrations) st.setIntegrations(d.integrations);
        st.setOffices(d.offices ?? [], d.projects ?? []);
      } else if (d.kind === "offices") st.setOffices(d.offices ?? []);
      else if (d.kind === "ack") {
        if (pendingOffice && d.officeId && d.ok) { pendingOffice = false; st.selectOffice(d.officeId); }
        // Dự án đang xem không còn chạy (vd. server vừa khởi động lại): về trạng thái giao dự án mới và báo CEO.
        if (!d.ok && d.error === "project not found" && st.officeId) {
          st.selectOffice(st.officeId);
          const text = "[warn] Dự án cũ không còn chạy (server đã khởi động lại). Tin nhắn chưa được gửi — hãy giao lại dự án.";
          useOffice.setState((s) => ({ feed: [...s.feed, { key: -Date.now(), ts: Date.now(), text, kind: "sys" as const }] }));
        }
      } else if (d.kind === "event") {
        const p = OfficeEvent.safeParse(d.event);
        if (p.success) st.apply(p.data);
      }
    };
  };
  open();
}

/** Khi chọn văn phòng: tải lại dự án đang chạy gần nhất của văn phòng đó (thẻ duyệt đang chờ, task, giai đoạn…). */
async function loadLatestProject(officeId: string) {
  try {
    const projects = (await (await fetch(`/api/offices/${encodeURIComponent(officeId)}/projects`)).json()) as { id: string; live?: boolean }[];
    const latest = projects.find((p) => p.live);
    if (!latest || useOffice.getState().officeId !== officeId || useOffice.getState().projectId) return;
    const events = (await (await fetch(`/api/projects/${encodeURIComponent(latest.id)}/events`)).json()) as unknown[];
    const parsed = events.map((e) => OfficeEvent.safeParse(e)).flatMap((p) => (p.success ? [p.data] : []));
    const st = useOffice.getState();
    if (st.officeId === officeId && !st.projectId) st.replay(parsed);
  } catch { /* không tải được lịch sử: văn phòng vẫn hiển thị trống */ }
}
if (!DEMO) useOffice.subscribe((s, prev) => { if (s.officeId && s.officeId !== prev.officeId) void loadLatestProject(s.officeId); });

export const sendCommand = (c: CeoCommand) => {
  if (DEMO) return demoCommand(c);
  if (c.type === "office.create") pendingOffice = true;
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(c));
};
