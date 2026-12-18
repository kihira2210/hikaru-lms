/**
 * Lightweight full-screen placeholder shown while a stored session is being
 * verified after a page reload, so the sign-in page does not flash.
 * Inline styles are used because the precompiled Tailwind bundle lacks arbitrary classes.
 * @returns The loading screen element.
 */
export default function SessionRestoreScreen() {
  return (
    <div
      data-testid="session-restoring"
      role="status"
      aria-live="polite"
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        background: "#ffffff",
      }}
    >
      <style>{"@keyframes hikaru-spin { to { transform: rotate(360deg); } }"}</style>
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: "50%",
          border: "4px solid #d9f1f1",
          borderTopColor: "#49bbbd",
          animation: "hikaru-spin 0.8s linear infinite",
        }}
      />
      <p style={{ color: "#6b7280", fontSize: 14 }}>Restoring your session...</p>
    </div>
  );
}
