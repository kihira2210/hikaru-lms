import React, { type CSSProperties } from "react";

interface FlipCardProps {
  frontContent: string;
  backContent: string;
  isFlipped: boolean;
  onClick: () => void;
}

/** Shared style of both faces (inline because `index.css` is a static, pre-built Tailwind bundle). */
const FACE_STYLE: CSSProperties = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  alignItems: "center",
  padding: "32px",
  backgroundColor: "white",
  borderRadius: 24,
  border: "6px solid #49bbbd",
  boxShadow: "0 25px 60px rgba(73, 187, 189, 0.3)",
  backfaceVisibility: "hidden",
  WebkitBackfaceVisibility: "hidden",
};

/** Scrollable text block inside a face: long answers scroll instead of overflowing the card. */
const TEXT_STYLE: CSSProperties = {
  width: "100%",
  maxHeight: "100%",
  overflowY: "auto",
  overflowX: "hidden",
  textAlign: "center",
  fontWeight: 700,
  fontSize: "clamp(1.5rem, 1.1rem + 1.6vw, 3rem)",
  lineHeight: 1.4,
  wordBreak: "break-word",
  hyphens: "auto",
};

/**
 * 3D flip card showing the front/back of one flashcard; clicking toggles the side.
 * Fills its parent frame, which must have an explicit height.
 * @param props - Face texts, flip state and the click handler.
 */
const FlipCard: React.FC<FlipCardProps> = ({ frontContent, backContent, isFlipped, onClick }) => (
  <div style={{ width: "100%", height: "100%", perspective: "1000px" }}>
    <div
      onClick={onClick}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        cursor: "pointer",
        transition: "transform 0.5s",
        transformStyle: "preserve-3d",
        transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
      }}
      data-testid="flashcard-flip-card"
    >
      <div style={FACE_STYLE} data-testid="flashcard-front">
        <div style={{ ...TEXT_STYLE, color: "#1f2937" }}>{frontContent}</div>
      </div>
      <div style={{ ...FACE_STYLE, transform: "rotateY(180deg)" }} data-testid="flashcard-back">
        <div style={{ ...TEXT_STYLE, color: "#2563eb" }}>{backContent}</div>
      </div>
    </div>
  </div>
);

export default FlipCard;
