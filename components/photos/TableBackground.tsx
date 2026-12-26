const fullFixed: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  pointerEvents: "none",
};

export function TableBackground() {
  return (
    <>
      {/* Base — follows the theme variable */}
      <div style={{ ...fullFixed, background: "var(--background)", zIndex: 0 }} />

      {/* Subtle radial highlight */}
      <div style={{ ...fullFixed, zIndex: 1,
        background: "radial-gradient(ellipse 70% 50% at 50% 35%, rgba(255,255,255,0.025) 0%, transparent 100%)" }}
      />

      {/* Faint cool-blue rim light */}
      <div style={{ ...fullFixed, zIndex: 1,
        background: "radial-gradient(ellipse 60% 18% at 50% 0%, rgba(37,99,235,0.06) 0%, transparent 100%)" }}
      />

      {/* Vignette */}
      <div style={{ ...fullFixed, zIndex: 2,
        background: "radial-gradient(ellipse 85% 70% at 50% 40%, transparent 40%, rgba(0,0,0,0.3) 100%)" }}
      />

      {/* Fine grain */}
      <div className="photo-grain" style={{ ...fullFixed, zIndex: 3, opacity: 0.09, mixBlendMode: "overlay" }}>
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} xmlns="http://www.w3.org/2000/svg">
          <defs>
            <filter id="surface-grain">
              <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="4" seed="7" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
          </defs>
          <rect width="100%" height="100%" filter="url(#surface-grain)" />
        </svg>
      </div>

      {/* Coarse grain overlay */}
      <svg className="photo-grain" style={{ ...fullFixed, zIndex: 6, width: "100%", height: "100%", opacity: 0.35, mixBlendMode: "overlay" }} xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="grain-overlay">
            <feTurbulence type="fractalNoise" baseFrequency="0.68" numOctaves="3" seed="11" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
        <rect width="100%" height="100%" filter="url(#grain-overlay)" />
      </svg>

      {/* Top fade */}
      <div style={{ ...fullFixed, bottom: "auto", height: 120, zIndex: 4, opacity: 0.55,
        background: "linear-gradient(to bottom, var(--background) 0%, transparent 100%)" }}
      />

      {/* Bottom fade */}
      <div style={{ ...fullFixed, top: "auto", height: 100, zIndex: 4, opacity: 0.55,
        background: "linear-gradient(to top, var(--background) 0%, transparent 100%)" }}
      />

    </>
  );
}
