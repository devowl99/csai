import { useNavigation } from "@/app/contexts/NavigationContext";
import { useAuth } from "@/app/contexts/AuthContext";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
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

import { reportService } from "@/services/reportService";

export function ReportDetailPage() {
  const { isLoggedIn } = useAuth();
  const { navigateTo } = useNavigation();
  const { reportId } = useParams();
  const [report, setReport] = useState<any>(null); // Type should be improved in real implementation
  const [isLoading, setIsLoading] = useState(true);

  // 로그인 체크 - 로그인하지 않은 경우 홈으로 리다이렉트
  useEffect(() => {
    if (!isLoggedIn) {
      toast.error("로그인이 필요합니다.");
      navigateTo("home");
    }
  }, [isLoggedIn, navigateTo]);

  useEffect(() => {
    const loadReport = async () => {
      if (!reportId) return;
      try {
        const data = await reportService.getReportDetail(reportId);
        setReport(data);
      } catch (error) {
        console.error(error);
        toast.error("보고서를 불러오는데 실패했습니다.");
      } finally {
        setIsLoading(false);
      }
    };
    loadReport();
  }, [reportId]);

  if (isLoading || !report) return <div className="min-h-screen bg-gray-50 flex items-center justify-center">Loading...</div>;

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
          <p className="text-lg text-gray-700 font-medium">{report.sessionInfo.title}</p>
          <div className="flex flex-wrap gap-3 mt-2 text-sm text-gray-600">
            <span className="flex items-center gap-1">
              <Clock className="size-4" />
              {report.sessionInfo.date}
            </span>
            <span>•</span>
            <span>{report.sessionInfo.duration}</span>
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
                {report.studySummary}
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}