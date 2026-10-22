import { createRoot } from "react-dom/client";
import { App } from "./App";
import { connect } from "./net";

connect();
createRoot(document.getElementById("root")!).render(<App />);
