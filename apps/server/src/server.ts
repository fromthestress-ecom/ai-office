import { buildApp } from "./app.js";
import { Manager } from "./manager.js";

const mgr = new Manager({ forceMock: process.argv.includes("--mock"), external: process.argv.includes("--external") });
const app = await buildApp(mgr);

const port = Number(process.env.PORT ?? 8787);
await app.listen({ port, host: "127.0.0.1" });
app.log.info(`AI Office server on :${port} (${mgr.mock ? "MOCK mode" : mgr.external ? "EXTERNAL driver" : "live Claude"})`);
