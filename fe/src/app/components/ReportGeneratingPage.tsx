import { useEffect, useState } from "react";
import { useAuth } from "@/app/contexts/AuthContext";
import { Card } from "@/app/components/ui/card";
import { Progress } from "@/app/components/ui/progress";
import { Badge } from "@/app/components/ui/badge";
import {
  Sparkles,
  FileText,
  TrendingUp,
  MessageSquare,
  CheckCircle,
  Loader2,
} from "lucide-react";
import { LoadingSpinner } from "@/app/components/ui/loading-spinner";
import { useNavigation } from "@/app/contexts/NavigationContext";
import logo from "figma:asset/3adfa4407f37a99bb33b7cb14553f7d2098728a9.png";

interface GenerationStep {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  status: "pending" | "processing" | "completed";
}

export function ReportGeneratingPage() {
  const { isLoggedIn } = useAuth();
  const { navigateTo } = useNavigation();
  const [progress, setProgress] = useState(0);
  const [steps, setSteps] = useState<GenerationStep[]>([
    {
      id: "1",
      label: "세션 데이터 수집",
      description: "녹화 영상 및 음성 데이터를 분석하고 있습니다...",
      icon: FileText,
      status: "processing",
    },
    {
      id: "2",
      label: "음성 텍스트 변환",
      description: "STT를 통해 답변 내용을 텍스트로 변환하고 있습니다...",
      icon: MessageSquare,
      status: "pending",
    },
    {
      id: "3",
      label: "AI 분석 진행",
      description: "면접 내용을 AI가 분석하고 평가하고 있습니다...",
      icon: Sparkles,
      status: "pending",
    },
    {
      id: "4",
      label: "보고서 생성",
      description: "개인별 맞춤 피드백 보고서를 생성하고 있습니다...",
      icon: TrendingUp,
      status: "pending",
    },
  ]);

  // 로그인 체크 - 로그인하지 않은 경우 홈으로 리다이렉트
  useEffect(() => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      navigateTo("home");
      return;
    }
  }, [isLoggedIn, navigateTo]);

  useEffect(() => {
    // Simulate progress
    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          // Navigate to report page after completion
          setTimeout(() => {
            navigateTo("report");
          }, 500);
          return 100;
        }
        return prev + 1;
      });
    }, 80); // Complete in ~8 seconds

    // Update steps based on progress
    const stepInterval = setInterval(() => {
      setProgress((currentProgress) => {
        if (currentProgress >= 25 && currentProgress < 50) {
          setSteps((prev) =>
            prev.map((step, idx) => {
              if (idx === 0) return { ...step, status: "completed" as const };
              if (idx === 1) return { ...step, status: "processing" as const };
              return step;
            })
          );
        } else if (currentProgress >= 50 && currentProgress < 75) {
          setSteps((prev) =>
            prev.map((step, idx) => {
              if (idx <= 1) return { ...step, status: "completed" as const };
              if (idx === 2) return { ...step, status: "processing" as const };
              return step;
            })
          );
        } else if (currentProgress >= 75) {
          setSteps((prev) =>
            prev.map((step, idx) => {
              if (idx <= 2) return { ...step, status: "completed" as const };
              if (idx === 3) return { ...step, status: "processing" as const };
              return step;
            })
          );
        }
        return currentProgress;
      });
    }, 100);

    return () => {
      clearInterval(progressInterval);
      clearInterval(stepInterval);
    };
  }, [navigateTo]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-50 flex items-center justify-center p-4">
      <Card className="max-w-2xl w-full p-8 shadow-xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center size-16 bg-gradient-to-br from-purple-600 to-blue-600 rounded-full mb-4">
            <Sparkles className="size-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            AI 분석 보고서 생성 중
          </h1>
          <p className="text-gray-600">
            화상 스터디 데이터를 분석하여 맞춤형 피드백을 생성하고 있습니다
          </p>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">진행률</span>
            <span className="text-sm font-bold text-blue-600">{progress}%</span>
          </div>
          <Progress value={progress} className="h-3" />
        </div>

        {/* Generation Steps */}
        <div className="space-y-4 mb-8">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <div
                key={step.id}
                className={`flex items-start gap-4 p-4 rounded-lg border-2 transition-all ${step.status === "completed"
                  ? "bg-green-50 border-green-300"
                  : step.status === "processing"
                    ? "bg-blue-50 border-blue-300"
                    : "bg-gray-50 border-gray-200"
                  }`}
              >
                {/* Icon */}
                <div
                  className={`flex-shrink-0 size-10 rounded-full flex items-center justify-center ${step.status === "completed"
                    ? "bg-green-500"
                    : step.status === "processing"
                      ? "bg-blue-500"
                      : "bg-gray-300"
                    }`}
                >
                  {step.status === "completed" ? (
                    <CheckCircle className="size-6 text-white" />
                  ) : step.status === "processing" ? (
                    <LoadingSpinner className="size-6 text-white" />
                  ) : (
                    <Icon className="size-5 text-white" />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-gray-900">{step.label}</h3>
                    {step.status === "completed" && (
                      <Badge className="bg-green-600">완료</Badge>
                    )}
                    {step.status === "processing" && (
                      <Badge className="bg-blue-600">진행 중</Badge>
                    )}
                  </div>
                  <p className="text-sm text-gray-600">{step.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Info */}
        <div className="bg-gradient-to-r from-purple-100 to-blue-100 rounded-lg p-4 border border-purple-200">
          <p className="text-sm text-gray-700 text-center">
            <span className="font-medium">💡 잠깐!</span> 보고서 생성에는 약 1-2분이
            소요됩니다. 이 페이지를 벗어나지 마세요.
          </p>
        </div>

        {/* Estimated Time */}
        <div className="mt-6 text-center text-sm text-gray-500">
          예상 완료 시간: 약 {Math.max(0, Math.ceil((100 - progress) * 0.08))}초
        </div>
      </Card>
    </div>
  );
}