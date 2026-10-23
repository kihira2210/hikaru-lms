import React from "react";

// --- PROPS ---
interface FlipCardProps {
  frontContent: string;
  backContent: string;
  isFlipped: boolean;
  onClick: () => void;
}

// --- COMPONENT ---
const FlipCard: React.FC<FlipCardProps> = ({
  frontContent,
  backContent,
  isFlipped,
  onClick,
}) => {
  // --- RENDER ---
  return (
    <div className="w-full h-full" style={{ perspective: "1000px" }}>
      <div
        onClick={onClick}
        className="relative w-full h-full cursor-pointer transition-transform duration-500"
        style={{
          transformStyle: "preserve-3d",
          transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
      >
        {/* --- FRONT SIDE --- */}
        <div
          className="absolute inset-0 w-full h-full bg-white rounded-3xl shadow-2xl flex items-center justify-center p-6 md:p-10"
          style={{
            border: "6px solid #49bbbd",
            boxShadow: "0 25px 60px rgba(73, 187, 189, 0.3)",
          }}
        >
          {/* Scrollable content container */}
          <div className="w-full h-full flex items-center justify-center overflow-y-auto overflow-x-hidden px-8 scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-transparent">
            <span
              className="text-gray-800 font-bold text-center leading-relaxed break-words hyphens-auto"
              style={{
                fontSize: "clamp(2.2rem, 5vw + 1vh, 7rem)",
                lineHeight: "1.4",
              }}
            >
              {frontContent}
            </span>
          </div>
        </div>

        {/* --- BACK SIDE --- */}
        <div
          className="absolute inset-0 w-full h-full bg-white rounded-3xl shadow-2xl flex items-center justify-center p-6 md:p-10"
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
            border: "6px solid #49bbbd",
            boxShadow: "0 25px 60px rgba(73, 187, 189, 0.3)",
          }}
        >
          {/* Scrollable content container */}
          <div className="w-full h-full flex items-center justify-center overflow-y-auto overflow-x-hidden px-8 scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-transparent">
            <span
              className="text-blue-600 font-bold text-center leading-relaxed break-words hyphens-auto"
              style={{
                fontSize: "clamp(2.2rem, 5vw + 1vh, 7rem)",
                lineHeight: "1.4",
              }}
            >
              {backContent}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FlipCard;