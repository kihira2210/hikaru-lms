import React, { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "../ui/button";
import { ArrowLeft, ArrowRight, X, Edit, Shuffle, CheckCircle, RefreshCw } from "lucide-react";
import FlipCard from "../shared/Flipcard";
import FlashcardEditor from "../edit/EditFlashcard";
import NavigationHeader from "../shared/NavigationHeader";

interface CardData {
  front: string;
  back: string;
}

interface FlashcardSet {
  id: string;
  title: string;
  description: string;
  cards: CardData[];
}

interface FlashcardViewerProps {
  contentId: string;
  onBack: () => void;
  onNavigate: (page: string) => void;
  onSignOut: () => void;
  currentUser?: { name: string; email: string; avatar?: string };
  isAdmin?: boolean;
}

export default function FlashcardViewer({
  contentId,
  onBack,
  onNavigate,
  onSignOut,
  currentUser,
  isAdmin = false,
}: FlashcardViewerProps) {
  const [flashcardSet, setFlashcardSet] = useState<FlashcardSet | null>(null);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [learnedCards, setLearnedCards] = useState<Set<number>>(new Set());
  const [cardOrder, setCardOrder] = useState<number[]>([]);
  const [isShuffled, setIsShuffled] = useState(false);
  const [isReversed, setIsReversed] = useState(false);
  const unsavedCheckRef = useRef<(() => boolean) | null>(null);

  useEffect(() => {
    const data = localStorage.getItem("flashcards_sets");
    if (data) {
      try {
        const allSets: FlashcardSet[] = JSON.parse(data);
        const targetSet = allSets.find(
          (set) => String(set.id) === String(contentId)
        );
        if (targetSet) {
          setFlashcardSet(targetSet);
          setCardOrder(Array.from({ length: targetSet.cards.length }, (_, i) => i));
        }
      } catch (error) {
        console.error(error);
      }
    }
  }, [contentId]);

  const handleShuffle = useCallback(() => {
    if (!flashcardSet) return;
    const newOrder = [...cardOrder];
    for (let i = newOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newOrder[i], newOrder[j]] = [newOrder[j], newOrder[i]];
    }
    setCardOrder(newOrder);
    setCurrentCardIndex(0);
    setIsFlipped(false);
    setIsShuffled(true);
  }, [flashcardSet, cardOrder]);

  const handleResetOrder = useCallback(() => {
    if (!flashcardSet) return;
    setCardOrder(Array.from({ length: flashcardSet.cards.length }, (_, i) => i));
    setCurrentCardIndex(0);
    setIsFlipped(false);
    setIsShuffled(false);
  }, [flashcardSet]);

  const handleToggleReverse = useCallback(() => {
    setIsReversed(prev => !prev);
    setIsFlipped(false);
  }, []);

  const handleMarkAsLearned = useCallback(() => {
    const actualIndex = cardOrder[currentCardIndex];
    setLearnedCards(prev => {
      const newSet = new Set(prev);
      if (newSet.has(actualIndex)) {
        newSet.delete(actualIndex);
      } else {
        newSet.add(actualIndex);
      }
      return newSet;
    });
  }, [currentCardIndex, cardOrder]);

  const handleEditClick = () => {
    setIsEditModalOpen(true);
  };

  const handleCloseModal = () => {
    if (unsavedCheckRef.current && unsavedCheckRef.current()) {
      if (!window.confirm("You have unsaved changes. Are you sure you want to close?")) {
        return;
      }
    }
    setIsEditModalOpen(false);
  };

  const handleEditSuccess = () => {
    setIsEditModalOpen(false);
    const data = localStorage.getItem("flashcards_sets");
    if (data) {
      try {
        const allSets: FlashcardSet[] = JSON.parse(data);
        const targetSet = allSets.find((set) => String(set.id) === String(contentId));
        if (targetSet) {
          setFlashcardSet(targetSet);
          setCardOrder(Array.from({ length: targetSet.cards.length }, (_, i) => i));
          setCurrentCardIndex(0);
          setLearnedCards(new Set());
        }
      } catch (error) {
        console.error(error);
      }
    }
  };

  const handleNext = useCallback(() => {
    if (flashcardSet && currentCardIndex < flashcardSet.cards.length - 1) {
      setIsFlipped(false);
      setTimeout(() => setCurrentCardIndex((prev) => prev + 1), 150);
    }
  }, [flashcardSet, currentCardIndex]);

  const handlePrev = useCallback(() => {
    if (currentCardIndex > 0) {
      setIsFlipped(false);
      setTimeout(() => setCurrentCardIndex((prev) => prev - 1), 150);
    }
  }, [currentCardIndex]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") handleNext();
      else if (e.key === "ArrowLeft") handlePrev();
      else if (e.key === " ") {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.key === "Escape") {
        onBack();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleNext, handlePrev, onBack]);

  if (!flashcardSet || cardOrder.length === 0) return <div className="fixed inset-0 bg-white z-[9999]" />;

  const actualIndex = cardOrder[currentCardIndex];
  const currentCard = flashcardSet.cards[actualIndex];
  const isCurrentLearned = learnedCards.has(actualIndex);

  return (
    <>
    {/* MAIN CONTAINER: Full screen, light gray background */}
    <div className="fixed inset-0 z-[9999] bg-[#F6F7FB] flex flex-col h-screen w-screen overflow-hidden">
      {/* === 1. HEADER with NavigationHeader === */}
      <div className="flex-none">
        <NavigationHeader
          onNavigate={onNavigate}
          onSignOut={onSignOut}
          currentPage="view-flashcard"
          currentUser={currentUser ?? { name: "Anonymous" }}
          isAdmin={isAdmin}
        />
      </div>

      {/* === 2. CONTROLS BAR (Fixed Height: 80px) === */}
      <div className="flex-none h-[80px] w-full flex items-center justify-between px-6 bg-white border-b">
        {/* Left: Back Button */}
        <Button
          variant="outline"
          onClick={onBack}
          className="bg-white border-gray-300 text-gray-700 hover:bg-gray-50 hover:text-gray-900 shadow-sm rounded-lg h-12 px-4 flex items-center gap-2 text-base font-medium transition-all cursor-pointer"
        >
          <X className="w-5 h-5" />
          <span>Back to Course</span>
        </Button>

        {/* Center: Progress */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-lg shadow-sm">
            <CheckCircle className="w-5 h-5 text-green-500" />
            <span className="text-sm font-medium text-gray-700">
              {learnedCards.size} / {flashcardSet?.cards.length || 0} Learned
            </span>
          </div>
        </div>

        {/* Right: Action Buttons */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={handleToggleReverse}
            className={`border-gray-300 shadow-sm rounded-lg h-12 px-4 flex items-center gap-2 cursor-pointer ${
              isReversed
                ? "bg-purple-500 text-white hover:bg-purple-600 border-purple-500"
                : "bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            <RefreshCw className="w-5 h-5" />
            <span>{isReversed ? "flip" : "flipped"}</span>
          </Button>
          <Button
            variant="outline"
            onClick={isShuffled ? handleResetOrder : handleShuffle}
            className="bg-white border-gray-300 text-gray-700 hover:bg-gray-50 shadow-sm rounded-lg h-12 px-4 flex items-center gap-2 cursor-pointer"
          >
            <Shuffle className="w-5 h-5" />
            <span>{isShuffled ? "Reset Order" : "Shuffle"}</span>
          </Button>
          <Button
            onClick={handleEditClick}
            className="bg-[#e63946] hover:bg-[#c72736] text-white rounded-lg h-12 px-4 flex items-center gap-2 cursor-pointer"
          >
            <Edit className="w-5 h-5" />
            <span>Edit</span>
          </Button>
        </div>
      </div>

      {/* === 3. BODY (Fills remaining space) === */}
      <div className="flex-1 w-full flex items-center justify-center px-4 md:px-10">
        {/* CARD CONTAINER: Fixed height via style */}
        <div
          className="w-full max-w-6xl relative"
          style={{ height: "60vh", minHeight: "400px" }}
        >
          {/* Learned Badge */}
          {isCurrentLearned && (
            <div className="absolute top-4 right-4 z-10 bg-green-500 text-white px-4 py-2 rounded-full flex items-center gap-2 shadow-lg">
              <CheckCircle className="w-5 h-5" />
              <span className="font-medium">Learned</span>
            </div>
          )}
          
          <FlipCard
            frontContent={isReversed ? currentCard.back : currentCard.front}
            backContent={isReversed ? currentCard.front : currentCard.back}
            isFlipped={isFlipped}
            onClick={() => setIsFlipped(!isFlipped)}
          />
        </div>
      </div>

      {/* === 4. FOOTER (Fixed Height: 140px) === */}
      <div className="flex-none h-[140px] flex flex-col items-center justify-start pt-4 gap-3">
        {/* Mark as Learned Button */}
        <Button
          onClick={handleMarkAsLearned}
          variant={isCurrentLearned ? "default" : "outline"}
          className={`h-10 px-6 rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
            isCurrentLearned
              ? "bg-green-500 hover:bg-green-600 text-white"
              : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
          }`}
        >
          <CheckCircle className="w-5 h-5" />
          <span>{isCurrentLearned ? "Learned" : "Mark as Learned"}</span>
        </Button>

        {/* NAVIGATION: Icons only */}
        <div className="flex items-center gap-16 md:gap-24 select-none">
          {/* Previous Button */}
          <button
            onClick={handlePrev}
            disabled={currentCardIndex === 0}
            className="p-4 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-200 disabled:opacity-20 disabled:cursor-not-allowed transition-all cursor-pointer"
            title="Previous"
          >
            <ArrowLeft
              className="w-10 h-10 md:w-12 md:h-12"
              strokeWidth={2.5}
            />
          </button>

          {/* Page Counter */}
          <span className="text-xl md:text-2xl font-bold text-gray-700 min-w-[60px] text-center">
            {currentCardIndex + 1} / {flashcardSet.cards.length}
          </span>

          {/* Next Button */}
          <button
            onClick={handleNext}
            disabled={currentCardIndex === flashcardSet.cards.length - 1}
            className="p-4 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-200 disabled:opacity-20 disabled:cursor-not-allowed transition-all cursor-pointer"
            title="Next"
          >
            <ArrowRight
              className="w-10 h-10 md:w-12 md:h-12"
              strokeWidth={2.5}
            />
          </button>
        </div>

        <p className="text-gray-400 text-xs font-bold uppercase tracking-widest">
          Space to flip • Arrows to navigate
        </p>
      </div>
    </div>
    
    {/* Edit Modal - Portal */}
    {isEditModalOpen && createPortal(
      <div 
        className="fixed top-0 left-0 right-0 bottom-0 flex items-center justify-center"
        style={{ 
          zIndex: 999999,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          position: 'fixed'
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            handleCloseModal();
          }
        }}
      >
        <div 
          className="bg-white rounded-lg shadow-2xl p-8 m-4"
          style={{ 
            zIndex: 1000000,
            width: '90vw',
            maxHeight: '90vh',
            overflowY: 'auto',
            position: 'relative'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={handleCloseModal}
            className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 text-2xl"
          >
            ×
          </button>
          
          <div className="mb-4">
            <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#2f327d] font-bold">
              Edit Flashcard Set
            </h2>
            <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mt-2">
              Update your flashcards below. Changes will be saved to your library.
            </p>
          </div>
          
          <FlashcardEditor
            contentId={contentId}
            onBack={handleCloseModal}
            onSuccess={handleEditSuccess}
            onCheckUnsavedRef={unsavedCheckRef}
          />
        </div>
      </div>,
      document.body
    )}
    </>
  );
}