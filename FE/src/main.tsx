  import { createRoot } from "react-dom/client";
  import { Toaster } from "sonner";
  import App from "./App.tsx";
  import "./index.css";
  // Hover/transition polish layer (plain CSS, applied after the precompiled Tailwind bundle)
  import "./styles/polish.css";

  // Global toast host used by admin actions (sonner injects its own styles)
  createRoot(document.getElementById("root")!).render(
    <>
      <App />
      <Toaster position="top-right" richColors />
    </>
  );
