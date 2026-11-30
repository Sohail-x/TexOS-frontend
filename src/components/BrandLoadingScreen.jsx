import { useState } from "react";
import "./BrandLoadingScreen.css";

export default function BrandLoadingScreen() {
  const [theme] = useState(() => {
    try {
      return localStorage.getItem("texos-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  return (
    <main
      className="brand-loading-screen"
      data-theme={theme}
      role="status"
      aria-live="polite"
      aria-label="Preparing your TexOS workspace"
    >
      <div className="brand-loader-mark" aria-hidden="true">
        <span className="brand-loader-orbit" />
        <span className="brand-loader-icon">T</span>
        <span className="brand-loader-spark" />
      </div>
      <div className="brand-loader-wordmark">Tex<span>OS</span></div>
      <p className="brand-loader-caption">Preparing your workspace</p>
      <div className="brand-loader-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </main>
  );
}
