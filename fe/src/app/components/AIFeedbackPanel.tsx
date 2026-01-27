import { Card } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { ScrollArea } from "@/app/components/ui/scroll-area";
import { Progress } from "@/app/components/ui/progress";
import {
  X,
  Sparkles,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Check,
} from "lucide-react";

interface AIFeedbackPanelProps {
  onClose: () => void;
}

interface FeedbackItem {
  type: "positive" | "negative" | "suggestion";
  message: string;
}

const MOCK_FEEDBACK = {
  overallScore: 78,
  metrics: {
    clarity: 82,
    technicalAccuracy: 75,
    communication: 80,
    confidence: 76,
  },
  feedback: [
    {
      type: "positive" as const,
      message: "명확한 답변 구조로 질문에 대한 이해도가 높습니다.",
    },
    {
      type: "positive" as const,
      message: "기술 용어를 정확하게 사용하고 있습니다.",
    },
    {
      type: "negative" as const,
      message: "답변 속도가 다소 느립니다. 핵심을 먼저 말하고 부연설명하는 것을 권장합니다.",
    },
    {
      type: "suggestion" as const,
      message: "실무 경험이나 구체적인 예시를 추가하면 답변의 설득력이 높아집니다.",
    },
    {
      type: "negative" as const,
      message: "'음', '저' 등의 불필요한 언어습관이 관찰됩니다.",
    },
  ],
  fillerWords: [
    { word: "음", count: 12 },
    { word: "저", count: 8 },
    { word: "그", count: 5 },
  ],
};

export function AIFeedbackPanel({ onClose }: AIFeedbackPanelProps) {
  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600";
    if (score >= 60) return "text-yellow-600";
    return "text-red-600";
  };

  return (
    <Card className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-purple-600" />
          <h3 className="font-bold text-lg">AI 실시간 피드백</h3>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="size-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          {/* Overall Score */}
          <div className="p-4 bg-gradient-to-br from-purple-50 to-blue-50 rounded-lg">
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-2">종합 점수</p>
              <p className={`text-5xl font-bold mb-2 ${getScoreColor(MOCK_FEEDBACK.overallScore)}`}>
                {MOCK_FEEDBACK.overallScore}
              </p>
              <p className="text-sm text-gray-600">/ 100점</p>
            </div>
          </div>

          {/* Metrics */}
          <div>
            <h4 className="font-medium text-sm text-gray-700 mb-3">세부 평가</h4>
            <div className="space-y-3">
              {Object.entries(MOCK_FEEDBACK.metrics).map(([key, value]) => {
                const labels: Record<string, string> = {
                  clarity: "명확성",
                  technicalAccuracy: "기술 정확도",
                  communication: "의사소통",
                  confidence: "자신감",
                };
                return (
                  <div key={key}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-gray-600">{labels[key]}</span>
                      <span className={`text-sm font-medium ${getScoreColor(value)}`}>
                        {value}점
                      </span>
                    </div>
                    <Progress value={value} className="h-2" />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Feedback Items */}
          <div>
            <h4 className="font-medium text-sm text-gray-700 mb-3">상세 피드백</h4>
            <div className="space-y-2">
              {MOCK_FEEDBACK.feedback.map((item, index) => (
                <div
                  key={index}
                  className={`p-3 rounded-lg border ${
                    item.type === "positive"
                      ? "bg-green-50 border-green-200"
                      : item.type === "negative"
                      ? "bg-red-50 border-red-200"
                      : "bg-blue-50 border-blue-200"
                  }`}
                >
                  <div className="flex gap-2">
                    {item.type === "positive" ? (
                      <TrendingUp className="size-4 text-green-600 flex-shrink-0 mt-0.5" />
                    ) : item.type === "negative" ? (
                      <TrendingDown className="size-4 text-red-600 flex-shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="size-4 text-blue-600 flex-shrink-0 mt-0.5" />
                    )}
                    <p className="text-sm text-gray-700">{item.message}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Filler Words */}
          <div>
            <h4 className="font-medium text-sm text-gray-700 mb-3">
              불필요한 언어습관
            </h4>
            <div className="p-3 bg-gray-50 rounded-lg border">
              <div className="space-y-2">
                {MOCK_FEEDBACK.fillerWords.map((item, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <span className="text-sm text-gray-700">"{item.word}"</span>
                    <Badge variant="secondary">{item.count}회</Badge>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-600 mt-3">
                불필요한 단어를 줄이면 답변이 더 명확해집니다.
              </p>
            </div>
          </div>

          {/* Tips */}
          <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="flex gap-2">
              <Sparkles className="size-5 text-blue-600 flex-shrink-0" />
              <div>
                <h4 className="font-medium text-sm text-gray-900 mb-2">
                  AI 추천 팁
                </h4>
                <ul className="space-y-1 text-sm text-gray-700">
                  <li className="flex gap-2">
                    <Check className="size-4 flex-shrink-0 mt-0.5 text-blue-600" />
                    <span>STAR 기법을 활용하여 답변을 구조화해보세요</span>
                  </li>
                  <li className="flex gap-2">
                    <Check className="size-4 flex-shrink-0 mt-0.5 text-blue-600" />
                    <span>숫자나 구체적인 지표를 활용하면 좋습니다</span>
                  </li>
                  <li className="flex gap-2">
                    <Check className="size-4 flex-shrink-0 mt-0.5 text-blue-600" />
                    <span>질문의 핵심을 먼저 파악하고 답변하세요</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </ScrollArea>
    </Card>
  );
}
