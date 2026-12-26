import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./App";
import { MemoryRouter } from "react-router-dom";
import { Replay } from "./Replay";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {import.meta.env.MODE === "replay" ? <MemoryRouter><Replay /></MemoryRouter> : <App />}
  </StrictMode>
);


