import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { VoiceClassifier } from "./components/VoiceClassifier";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <VoiceClassifier />
  </StrictMode>
);
