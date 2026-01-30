import { useNavigation } from "@/app/contexts/NavigationContext";
import { useAuth } from "@/app/contexts/AuthContext";
import { useEffect } from "react";
import { toast } from "sonner";
import { Header } from "@/app/components/Header";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { Separator } from "@/app/components/ui/separator";
import {
  ArrowLeft,
  Sparkles,
  Clock,
  FileText
} from "lucide-react";

// Mock report data
const MOCK_REPORT = {
  sessionInfo: {
    title: "네이버 백엔드 면접 스터디",
    date: "2026-01-21",
    duration: "45분",
    participantCount: 3
  },
  studySummary: `오늘 스터디에서는 네이버 백엔드 개발자 면접 준비를 위해 Spring Boot와 데이터베이스 설계에 대해 심도 있게 다뤘습니다. 특히 Spring의 핵심 개념인 IoC(Inversion of Control)와 DI(Dependency Injection)의 중요성에 대해 토론하며, 실제 프로젝트에서 어떻게 활용되는지 구체적인 사례를 공유했습니다.

또한 데이터베이스 설계에서 정규화와 역정규화의 트레이드오프, 인덱스 설계 전략 등 성능 최적화 방법론에 대해 논의했습니다. 각자 경험한 프로젝트 사례를 바탕으로 실무에서 마주칠 수 있는 다양한 문제 상황과 해결 방법을 공유하며 실전 감각을 키울 수 있었습니다.`
};

export function ReportDetailPage() {
  const { isLoggedIn } = useAuth();
  const { navigateTo } = useNavigation();

  // 로그인 체크 - 로그인하지 않은 경우 홈으로 리다이렉트
  useEffect(() => {
    if (!isLoggedIn) {
      toast.error("로그인이 필요합니다.");
      navigateTo("home");
    }
  }, [isLoggedIn, navigateTo]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      {/* Page Header */}
      <div className="bg-white border-b">
        <div className="container mx-auto px-4 py-6">
          <Button
            variant="ghost"
            className="gap-2 mb-4"
            onClick={() => navigateTo("mypage")}
          >
            <ArrowLeft className="size-4" />
            마이페이지로 돌아가기
          </Button>

          <div className="flex items-center gap-3 mb-2">
            <Sparkles className="size-6 text-purple-600" />
            <h1 className="text-3xl font-bold text-gray-900">
              스터디 세션 보고서
            </h1>
          </div>
          <p className="text-lg text-gray-700 font-medium">{MOCK_REPORT.sessionInfo.title}</p>
          <div className="flex flex-wrap gap-3 mt-2 text-sm text-gray-600">
            <span className="flex items-center gap-1">
              <Clock className="size-4" />
              {MOCK_REPORT.sessionInfo.date}
            </span>
            <span>•</span>
            <span>{MOCK_REPORT.sessionInfo.duration}</span>
          </div>
        </div>
      </div>

      {/* Single Page Report */}
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="bg-white rounded-lg shadow-sm border p-8">
          {/* AI Study Summary */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <FileText className="size-5 text-blue-600" />
              <h2 className="text-xl font-bold text-gray-900">스터디 요약</h2>
            </div>
            <div className="prose prose-gray max-w-none">
              <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                {MOCK_REPORT.studySummary}
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}