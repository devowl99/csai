import { useState } from "react";
import { Card } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { ScrollArea } from "@/app/components/ui/scroll-area";
import {
  X,
  Clock,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
} from "lucide-react";

interface Question {
  id: string;
  text: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
}

interface InterviewQuestionPanelProps {
  onClose: () => void;
}

const MOCK_QUESTIONS: Question[] = [
  {
    id: "1",
    text: "JVM의 메모리 구조에 대해 설명하고, 각 영역의 역할을 설명해주세요.",
    category: "소프트웨어 개발",
    difficulty: "medium",
  },
  {
    id: "2",
    text: "RESTful API 설계 원칙에 대해 설명하고, 실무에서 적용한 경험을 공유해주세요.",
    category: "애플리케이션 설계",
    difficulty: "medium",
  },
  {
    id: "3",
    text: "데이터베이스 트랜잭션의 ACID 속성에 대해 설명해주세요.",
    category: "데이터베이스",
    difficulty: "easy",
  },
  {
    id: "4",
    text: "마이크로서비스 아키텍처의 장단점과 모놀리식 아키텍처와의 차이점을 설명해주세요.",
    category: "시스템 구조",
    difficulty: "hard",
  },
];

const DIFFICULTY_COLORS = {
  easy: "bg-green-100 text-green-700",
  medium: "bg-yellow-100 text-yellow-700",
  hard: "bg-red-100 text-red-700",
};

const DIFFICULTY_LABELS = {
  easy: "쉬움",
  medium: "보통",
  hard: "어려움",
};

export function InterviewQuestionPanel({ onClose }: InterviewQuestionPanelProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);

  const currentQuestion = MOCK_QUESTIONS[currentQuestionIndex];

  const handlePrevQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
      handleResetTimer();
    }
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < MOCK_QUESTIONS.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      handleResetTimer();
    }
  };

  const handleToggleTimer = () => {
    setIsTimerRunning(!isTimerRunning);
  };

  const handleResetTimer = () => {
    setIsTimerRunning(false);
    setElapsedTime(0);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Timer effect (mock - in real app would use setInterval)
  // useEffect(() => {
  //   let interval: NodeJS.Timeout;
  //   if (isTimerRunning) {
  //     interval = setInterval(() => {
  //       setElapsedTime(prev => prev + 1);
  //     }, 1000);
  //   }
  //   return () => clearInterval(interval);
  // }, [isTimerRunning]);

  return (
    <Card className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div>
          <h3 className="font-bold text-lg">면접 질문</h3>
          <p className="text-sm text-gray-600">
            {currentQuestionIndex + 1} / {MOCK_QUESTIONS.length}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="size-4" />
        </Button>
      </div>

      {/* Current Question */}
      <div className="p-6 border-b bg-blue-50">
        <div className="flex items-center gap-2 mb-3">
          <Badge variant="secondary">{currentQuestion.category}</Badge>
          <Badge className={DIFFICULTY_COLORS[currentQuestion.difficulty]}>
            {DIFFICULTY_LABELS[currentQuestion.difficulty]}
          </Badge>
        </div>
        <p className="text-lg text-gray-900 leading-relaxed">
          {currentQuestion.text}
        </p>
      </div>

      {/* Timer */}
      <div className="p-6 border-b bg-gray-50">
        <div className="text-center mb-4">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Clock className="size-5 text-gray-600" />
            <span className="text-sm font-medium text-gray-600">답변 시간</span>
          </div>
          <div className="text-4xl font-bold text-gray-900 mb-4">
            {formatTime(elapsedTime)}
          </div>
        </div>
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleToggleTimer}
            className="gap-2"
          >
            {isTimerRunning ? (
              <>
                <Pause className="size-4" />
                일시정지
              </>
            ) : (
              <>
                <Play className="size-4" />
                시작
              </>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleResetTimer}
            className="gap-2"
          >
            <RotateCcw className="size-4" />
            초기화
          </Button>
        </div>
      </div>

      {/* Question Navigation */}
      <div className="p-4 border-b">
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrevQuestion}
            disabled={currentQuestionIndex === 0}
            className="gap-2"
          >
            <ChevronLeft className="size-4" />
            이전 질문
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleNextQuestion}
            disabled={currentQuestionIndex === MOCK_QUESTIONS.length - 1}
            className="gap-2"
          >
            다음 질문
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      {/* All Questions List */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-2">
          <h4 className="font-medium text-sm text-gray-700 mb-3">
            전체 질문 목록
          </h4>
          {MOCK_QUESTIONS.map((question, index) => (
            <button
              key={question.id}
              className={`w-full text-left p-3 rounded-lg border transition-colors ${
                index === currentQuestionIndex
                  ? "bg-blue-50 border-blue-300"
                  : "bg-white border-gray-200 hover:bg-gray-50"
              }`}
              onClick={() => {
                setCurrentQuestionIndex(index);
                handleResetTimer();
              }}
            >
              <div className="flex items-start gap-2 mb-2">
                <span className="font-medium text-sm text-gray-900">
                  {index + 1}.
                </span>
                <div className="flex-1">
                  <p className="text-sm text-gray-900 line-clamp-2">
                    {question.text}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 ml-5">
                <Badge variant="outline" className="text-xs">
                  {question.category}
                </Badge>
                <Badge
                  className={`text-xs ${DIFFICULTY_COLORS[question.difficulty]}`}
                >
                  {DIFFICULTY_LABELS[question.difficulty]}
                </Badge>
              </div>
            </button>
          ))}
        </div>
      </ScrollArea>
    </Card>
  );
}
