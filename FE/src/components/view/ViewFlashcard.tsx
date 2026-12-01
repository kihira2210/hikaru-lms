import type { CSSProperties, MouseEvent } from "react";
import { Button } from "../ui/button";
import { ArrowLeft, ArrowRight, Shuffle, CheckCircle, ListRestart } from "lucide-react";
import FlipCard from "../shared/Flipcard";
import NavigationHeader from "../shared/NavigationHeader";
import EditContentButton from "../shared/EditContentButton";
import BackButton from "../shared/BackButton";
import { useFlashcardStudy } from "./flashcard/useFlashcardStudy";
import { canEditContent } from "../../services/permissions";

interface FlashcardViewerProps {
  contentId: string;
  onBack: () => void;
  /** Opens the full-screen flashcard editor (shown only to users allowed to edit). */
  onEdit?: (id: string) => void;
  onNavigate: (page: string) => void;
  onSignOut: () => void;
  currentUser?: { name: string; email?: string; avatar?: string };
  isAdmin?: boolean;
}

/** Full-viewport centered container for the loading and error states. */
const CENTERED_SCREEN: CSSProperties = {
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  backgroundColor: "white",
};

/** Layout styles are inline because `index.css` is a static, pre-built Tailwind bundle. */
const CONTROLS_BAR: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: 12,
  padding: "28px 0 16px",
  borderBottom: "1px solid #e5e7eb",
};

const LEARNED_BADGE: CSSProperties = {
  position: "absolute",
  top: 16,
  right: 16,
  zIndex: 10,
  pointerEvents: "none",
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "8px 16px",
  borderRadius: 999,
  backgroundColor: "#22c55e",
  color: "white",
  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
};

/** Toolbar button layout (padding 8px 14px so labels never touch the border). */
const TOOL_BUTTON: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  height: 44,
  padding: "8px 14px",
  borderRadius: 10,
  border: "1px solid #d1d5db",
  background: "#ffffff",
  color: "#374151",
  fontSize: 15,
  fontWeight: 500,
};

/** Keyboard shortcut hint lines shown under the navigation arrows. */
const HINT_LINE: CSSProperties = { margin: 0, fontSize: 13, fontWeight: 600, color: "#6b7280", letterSpacing: "0.04em" };

const NAV_BUTTON_CLASS =
  "p-4 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-200 disabled:opacity-20 disabled:cursor-not-allowed transition-all cursor-pointer";

/**
 * Flashcard study view backed by GET /content/flashcard/:id. Learned marks are
 * session-only; Edit opens the full-screen editor for authorized users.
 * @param props - Deck ID plus navigation, sign-out and current user info for the header.
 */
export default function FlashcardViewer({ contentId, onBack, onEdit, onNavigate, onSignOut, currentUser, isAdmin = false }: FlashcardViewerProps) {
  const study = useFlashcardStudy(contentId, onBack);
  const { deck, currentCard, currentIndex, total, isCurrentLearned } = study;

  /** Toggles the learned mark and drops focus so Space keeps flipping the card instead of re-clicking. */
  const handleToggleLearned = (event: MouseEvent<HTMLButtonElement>) => {
    study.toggleLearned();
    event.currentTarget.blur();
  };

  if (study.isLoading && !deck) {
    return (
      <div style={{ ...CENTERED_SCREEN, color: "#2f327d", fontWeight: 500 }} data-testid="flashcard-view-loading">
        Loading flashcards...
      </div>
    );
  }

  if (!deck || !currentCard) {
    return (
      <div style={{ ...CENTERED_SCREEN, flexDirection: "column", gap: 16 }}>
        <p role="alert" style={{ color: "red" }} data-testid="flashcard-view-error">
          {study.loadError ?? "This flashcard set has no cards yet."}
        </p>
        <BackButton onClick={onBack} testId="flashcard-view-back-button" />
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", backgroundColor: "#F6F7FB" }}>
      <NavigationHeader
        onNavigate={onNavigate}
        onSignOut={onSignOut}
        currentPage="view-flashcard"
        currentUser={currentUser ?? { name: "Anonymous" }}
        isAdmin={isAdmin}
      />

      {/* Page frame: same max width and horizontal gutters as the editor screens */}
      <div className="max-w-[1680px] mx-auto px-[120px] w-full">
      {/* Controls bar: back, progress and study actions */}
      <div style={CONTROLS_BAR}>
        <BackButton onClick={onBack} testId="flashcard-view-back-button" />

        <div
          className="flex items-center gap-2 bg-white rounded-lg shadow-sm"
          style={{ padding: "8px 14px", border: "1px solid #e5e7eb" }}
        >
          <CheckCircle className="w-5 h-5 text-green-500" />
          <span className="text-sm font-medium text-gray-700" data-testid="flashcard-learned-count">
            {study.learnedCount} / {total} Learned
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Shuffle stays available for repeated shuffles; Reset Order is only enabled once shuffled */}
          <button type="button" onClick={study.shuffle} className="hk-btn-outline" style={TOOL_BUTTON} data-testid="flashcard-shuffle-button">
            <Shuffle width={18} height={18} />
            <span>Shuffle</span>
          </button>
          <button
            type="button"
            onClick={study.resetOrder}
            disabled={!study.isShuffled}
            className="hk-btn-outline"
            style={{ ...TOOL_BUTTON, opacity: study.isShuffled ? 1 : 0.45, cursor: study.isShuffled ? "pointer" : "not-allowed" }}
            title={study.isShuffled ? "Restore the original card order" : "Cards are in their original order"}
            data-testid="flashcard-reset-order-button"
          >
            <ListRestart width={18} height={18} />
            <span>Reset Order</span>
          </button>
          {onEdit && canEditContent(deck) && (
            <EditContentButton onClick={() => onEdit(deck.id)} testId="flashcard-edit-button" />
          )}
        </div>
      </div>

      {/* Card area: stable viewport-relative height so the card never collapses */}
      <div style={{ display: "flex", justifyContent: "center", padding: "32px 0 16px" }}>
        <div
          style={{ position: "relative", width: "100%", maxWidth: 1100, height: "clamp(280px, 50vh, 440px)" }}
          data-testid="flashcard-card-frame"
        >
          {isCurrentLearned && (
            <div style={LEARNED_BADGE}>
              <CheckCircle style={{ width: 20, height: 20 }} />
              <span style={{ fontWeight: 500 }}>Learned</span>
            </div>
          )}
          <FlipCard
            frontContent={study.isReversed ? currentCard.back : currentCard.front}
            backContent={study.isReversed ? currentCard.front : currentCard.back}
            isFlipped={study.isFlipped}
            onClick={study.toggleFlip}
          />
        </div>
      </div>

      {/* Footer: learned toggle and navigation */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, padding: "8px 0 32px" }}>
        <Button
          type="button"
          onClick={handleToggleLearned}
          variant={isCurrentLearned ? "default" : "outline"}
          className={`h-10 px-6 rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
            isCurrentLearned ? "bg-green-500 hover:bg-green-600 text-white" : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
          }`}
          data-testid="flashcard-learned-button"
        >
          <CheckCircle className="w-5 h-5" />
          <span>{isCurrentLearned ? "Learned" : "Mark as Learned"}</span>
        </Button>

        <div style={{ display: "flex", alignItems: "center", gap: 64, userSelect: "none" }}>
          <button onClick={study.goPrev} disabled={currentIndex === 0} className={NAV_BUTTON_CLASS} title="Previous" data-testid="flashcard-prev-button">
            <ArrowLeft style={{ width: 40, height: 40 }} strokeWidth={2.5} />
          </button>
          <span style={{ fontSize: 22, fontWeight: 700, color: "#374151", minWidth: 60, textAlign: "center" }} data-testid="flashcard-position">
            {currentIndex + 1} / {total}
          </span>
          <button onClick={study.goNext} disabled={currentIndex === total - 1} className={NAV_BUTTON_CLASS} title="Next" data-testid="flashcard-next-button">
            <ArrowRight style={{ width: 40, height: 40 }} strokeWidth={2.5} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }} data-testid="flashcard-shortcut-hint">
          <p style={HINT_LINE}>Space: flip</p>
          <p style={HINT_LINE}>←: move left, →: move right</p>
        </div>
      </div>
      </div>
    </div>
  );
}
