import { useState } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import Footer from "../shared/Footer";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { Label } from "../ui/label";
import { ChevronLeft, ChevronRight, Check, X, Play, Pause, MessageCircle } from "lucide-react";
import { Textarea } from "../ui/textarea";

interface ContentInteractionProps {
  content: any;
  onNavigate: (page: string) => void;
  onSignOut: () => void;
  currentUser: { name: string; email: string; avatar?: string };
}

export default function ContentInteraction({ content, onNavigate, onSignOut, currentUser }: ContentInteractionProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [comment, setComment] = useState("");
  const [comments, setComments] = useState([
    { user: "John Doe", text: "Great content! Really helpful.", time: "2 hours ago" },
    { user: "Jane Smith", text: "Thanks for sharing this.", time: "5 hours ago" },
  ]);

  // Mock data for different content types
  const quizData = [
    {
      question: "What is the correct syntax for declaring a variable in JavaScript?",
      options: ["var x = 5;", "variable x = 5;", "v x = 5;", "int x = 5;"],
      correct: 0,
    },
    {
      question: "Which method is used to add an element at the end of an array?",
      options: ["push()", "pop()", "shift()", "unshift()"],
      correct: 0,
    },
    {
      question: "What does CSS stand for?",
      options: ["Creative Style Sheets", "Cascading Style Sheets", "Computer Style Sheets", "Colorful Style Sheets"],
      correct: 1,
    },
  ];

  const flashcardData = [
    { front: "What is React?", back: "A JavaScript library for building user interfaces" },
    { front: "What is JSX?", back: "JavaScript XML - a syntax extension for JavaScript" },
    { front: "What is a Hook?", back: "Functions that let you use state and other React features in function components" },
  ];

  const renderQuiz = () => {
    const currentQuestion = quizData[currentIndex];
    const progress = ((currentIndex + 1) / quizData.length) * 100;

    if (showResults) {
      const score = Object.entries(userAnswers).reduce((acc, [index, answer]) => {
        return acc + (parseInt(answer) === quizData[parseInt(index)].correct ? 1 : 0);
      }, 0);
      const percentage = (score / quizData.length) * 100;

      return (
        <Card className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
          <div className="text-center py-12">
            <div className="mb-8">
              <div className="size-[120px] mx-auto mb-6 rounded-full bg-[#49bbbd] bg-opacity-10 flex items-center justify-center">
                <Check className="size-16 text-[#49bbbd]" />
              </div>
              <h2 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
                Quiz Completed!
              </h2>
              <p className="font-['Poppins',sans-serif] text-[24px] text-[#696984] mb-2">
                Your Score: {score}/{quizData.length}
              </p>
              <p className="font-['Poppins',sans-serif] text-[32px] text-[#49bbbd]">
                {percentage}%
              </p>
            </div>

            <div className="space-y-4 mb-8">
              {quizData.map((q, index) => {
                const userAnswer = parseInt(userAnswers[index] || "-1");
                const isCorrect = userAnswer === q.correct;
                return (
                  <div
                    key={index}
                    className={`p-4 rounded-[12px] text-left ${
                      isCorrect ? "bg-green-50 border-2 border-green-500" : "bg-red-50 border-2 border-red-500"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {isCorrect ? (
                        <Check className="size-6 text-green-600 mt-1" />
                      ) : (
                        <X className="size-6 text-red-600 mt-1" />
                      )}
                      <div className="flex-1">
                        <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641] mb-2">
                          {q.question}
                        </p>
                        <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                          Your answer: {q.options[userAnswer] || "Not answered"}
                        </p>
                        {!isCorrect && (
                          <p className="font-['Poppins',sans-serif] text-[14px] text-green-600">
                            Correct answer: {q.options[q.correct]}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-4 justify-center">
              <Button
                onClick={() => {
                  setCurrentIndex(0);
                  setUserAnswers({});
                  setShowResults(false);
                }}
                variant="outline"
                className="h-[60px] px-8 rounded-[12px]"
              >
                Retake Quiz
              </Button>
              <Button
                onClick={() => onNavigate("home")}
                className="h-[60px] px-8 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
              >
                Back to Courses
              </Button>
            </div>
          </div>
        </Card>
      );
    }

    return (
      <Card className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <p className="font-['Poppins',sans-serif] text-[18px] text-[#696984]">
              Question {currentIndex + 1} of {quizData.length}
            </p>
            <Badge className="bg-[#49bbbd]">{Math.round(progress)}%</Badge>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <h3 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-8">
          {currentQuestion.question}
        </h3>

        <RadioGroup
          value={userAnswers[currentIndex]?.toString()}
          onValueChange={(value: string) => setUserAnswers({ ...userAnswers, [currentIndex]: value })}
          className="space-y-4 mb-8"
        >
          {currentQuestion.options.map((option, index) => (
            <div
              key={index}
              className="flex items-center space-x-3 p-4 rounded-[12px] border-2 border-gray-200 hover:border-[#49bbbd] transition-colors cursor-pointer"
            >
              <RadioGroupItem value={index.toString()} id={`option-${index}`} />
              <Label
                htmlFor={`option-${index}`}
                className="font-['Poppins',sans-serif] text-[18px] text-[#252641] cursor-pointer flex-1"
              >
                {option}
              </Label>
            </div>
          ))}
        </RadioGroup>

        <div className="flex gap-4">
          <Button
            onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
            disabled={currentIndex === 0}
            variant="outline"
            className="flex-1 h-[60px] rounded-[12px]"
          >
            <ChevronLeft className="size-5 mr-2" />
            Previous
          </Button>
          <Button
            onClick={() => {
              if (currentIndex === quizData.length - 1) {
                setShowResults(true);
              } else {
                setCurrentIndex(currentIndex + 1);
              }
            }}
            className="flex-1 h-[60px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
          >
            {currentIndex === quizData.length - 1 ? "Submit" : "Next"}
            <ChevronRight className="size-5 ml-2" />
          </Button>
        </div>
      </Card>
    );
  };

  const renderFlashcard = () => {
    const currentCard = flashcardData[currentIndex];
    const progress = ((currentIndex + 1) / flashcardData.length) * 100;

    return (
      <Card className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <p className="font-['Poppins',sans-serif] text-[18px] text-[#696984]">
              Card {currentIndex + 1} of {flashcardData.length}
            </p>
            <Badge className="bg-[#49bbbd]">{Math.round(progress)}%</Badge>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <div
          onClick={() => setIsFlipped(!isFlipped)}
          className="relative h-[400px] mb-8 cursor-pointer perspective-1000"
        >
          <div
            className={`w-full h-full transition-transform duration-500 transform-style-3d ${
              isFlipped ? "rotate-y-180" : ""
            }`}
          >
            <div
              className={`absolute w-full h-full backface-hidden rounded-[20px] bg-[#49bbbd] bg-opacity-10 border-2 border-[#49bbbd] flex items-center justify-center p-8 ${
                isFlipped ? "hidden" : ""
              }`}
            >
              <div className="text-center">
                <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-4">
                  FRONT
                </p>
                <p className="font-['Poppins',sans-serif] text-[32px] text-[#252641]">
                  {currentCard.front}
                </p>
              </div>
            </div>
            <div
              className={`absolute w-full h-full backface-hidden rounded-[20px] bg-[#f48c06] bg-opacity-10 border-2 border-[#f48c06] flex items-center justify-center p-8 ${
                !isFlipped ? "hidden" : ""
              }`}
            >
              <div className="text-center">
                <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-4">
                  BACK
                </p>
                <p className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">
                  {currentCard.back}
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] text-center mb-6">
          Click card to flip
        </p>

        <div className="flex gap-4">
          <Button
            onClick={() => {
              setCurrentIndex(Math.max(0, currentIndex - 1));
              setIsFlipped(false);
            }}
            disabled={currentIndex === 0}
            variant="outline"
            className="flex-1 h-[60px] rounded-[12px]"
          >
            <ChevronLeft className="size-5 mr-2" />
            Previous
          </Button>
          <Button
            onClick={() => {
              if (currentIndex < flashcardData.length - 1) {
                setCurrentIndex(currentIndex + 1);
                setIsFlipped(false);
              }
            }}
            disabled={currentIndex === flashcardData.length - 1}
            className="flex-1 h-[60px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
          >
            Next
            <ChevronRight className="size-5 ml-2" />
          </Button>
        </div>
      </Card>
    );
  };

  const renderVideo = () => {
    return (
      <Card className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)]">
        <div className="aspect-video bg-black rounded-[12px] mb-6 relative overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1762330910399-95caa55acf04?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxvbmxpbmUlMjBsZWFybmluZyUyMGVkdWNhdGlvbnxlbnwxfHx8fDE3NjI1MjcyNzh8MA&ixlib=rb-4.1.0&q=80&w=1080"
            alt="Video"
            className="w-full h-full object-cover"
          />
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-40 hover:bg-opacity-50 transition-all"
          >
            {isPlaying ? (
              <Pause className="size-20 text-white" />
            ) : (
              <Play className="size-20 text-white" />
            )}
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="font-['Poppins',sans-serif] text-[24px] text-[#252641] mb-2">
              Interactive Notes
            </h3>
            <div className="space-y-2">
              <div className="p-4 bg-gray-50 rounded-[12px] cursor-pointer hover:bg-gray-100 transition-colors">
                <p className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd] mb-1">
                  00:45 - Introduction
                </p>
                <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">
                  Overview of key concepts covered in this lesson
                </p>
              </div>
              <div className="p-4 bg-gray-50 rounded-[12px] cursor-pointer hover:bg-gray-100 transition-colors">
                <p className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd] mb-1">
                  03:20 - Main Content
                </p>
                <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">
                  Deep dive into the core topics with examples
                </p>
              </div>
              <div className="p-4 bg-gray-50 rounded-[12px] cursor-pointer hover:bg-gray-100 transition-colors">
                <p className="font-['Poppins',sans-serif] text-[14px] text-[#49bbbd] mb-1">
                  07:15 - Summary
                </p>
                <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">
                  Recap and key takeaways from the lesson
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>
    );
  };

  const contentType = content?.type || "quiz";

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <NavigationHeader
        onNavigate={onNavigate}
        onSignOut={onSignOut}
        currentPage="home"
        currentUser={currentUser}
        isAdmin={false}
      />

      <div className="flex-1 py-16">
        <div className="max-w-[1200px] mx-auto px-[120px]">
          {/* Header */}
          <div className="flex items-center justify-between mb-12">
            <div>
              <button
                onClick={() => onNavigate("home")}
                className="font-['Poppins',sans-serif] text-[18px] text-[#49bbbd] hover:underline mb-4"
              >
                ← Back to Course
              </button>
              <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-4">
                {content?.title || "JavaScript Fundamentals Quiz"}
              </h1>
              <div className="flex items-center gap-4">
                <Badge className={`${
                  contentType === "quiz" ? "bg-[#545ae8]" :
                  contentType === "flashcard" ? "bg-[#f48c06]" :
                  contentType === "video" ? "bg-[#e63946]" : "bg-[#49bbbd]"
                }`}>
                  {contentType.charAt(0).toUpperCase() + contentType.slice(1)}
                </Badge>
                <p className="font-['Poppins',sans-serif] text-[16px] text-[#696984]">
                  {content?.course || "JavaScript Fundamentals"}
                </p>
              </div>
            </div>
          </div>

          {/* Content */}
          {contentType === "quiz" && renderQuiz()}
          {contentType === "flashcard" && renderFlashcard()}
          {contentType === "video" && renderVideo()}

          {/* Comments Section */}
          {content?.isPublic && (
            <Card className="p-8 rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] mt-8">
              <div className="flex items-center gap-3 mb-6">
                <MessageCircle className="size-6 text-[#49bbbd]" />
                <h3 className="font-['Poppins',sans-serif] text-[24px] text-[#252641]">
                  Comments
                </h3>
              </div>

              <div className="mb-6">
                <Textarea
                  placeholder="Add a comment..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="min-h-[100px] rounded-[12px] mb-4"
                />
                <Button
                  onClick={() => {
                    if (comment.trim()) {
                      setComments([
                        { user: currentUser.name, text: comment, time: "Just now" },
                        ...comments,
                      ]);
                      setComment("");
                    }
                  }}
                  className="h-[50px] px-6 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
                >
                  Post Comment
                </Button>
              </div>

              <div className="space-y-4">
                {comments.map((c, index) => (
                  <div key={index} className="p-4 bg-gray-50 rounded-[12px]">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-['Poppins',sans-serif] text-[16px] text-[#252641]">
                        {c.user}
                      </p>
                      <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                        {c.time}
                      </p>
                    </div>
                    <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984]">
                      {c.text}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
}
