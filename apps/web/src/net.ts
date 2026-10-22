import { OfficeEvent, type CeoCommand } from "@ai-office/shared";
import { useOffice } from "./store";

let ws: WebSocket | undefined;

/** Kết nối WebSocket, tự nối lại; Event được kiểm tra bằng schema chung trước khi vào store. */
export function connect() {
  const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
  const open = () => {
    ws = new WebSocket(url);
    ws.onopen = () => useOffice.getState().setConnected(true);
    ws.onclose = () => { useOffice.getState().setConnected(false); setTimeout(open, 1500); };
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data as string);
      if (d.kind === "hello") useOffice.getState().setConnected(true, d.mock);
      else if (d.kind === "event") {
        const p = OfficeEvent.safeParse(d.event);
        if (p.success) useOffice.getState().apply(p.data);
      }
    };
  };
  open();
}

export const sendCommand = (c: CeoCommand) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify(c));
