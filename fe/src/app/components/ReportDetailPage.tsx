import { useNavigation } from "@/app/contexts/NavigationContext";
import { useAuth } from "@/app/contexts/AuthContext";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";
import { Header } from "@/app/components/Header";
import { Footer } from "@/app/components/Footer";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Card } from "@/app/components/ui/card";
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle,
  Bookmark
} from "lucide-react";
import { reportService } from "@/services/reportService";
import type { ReportDetail, ReportStatus } from "@/types/api";

export function ReportDetailPage() {
  const { isLoggedIn } = useAuth();
  const { navigateTo } = useNavigation();
  const { reportId } = useParams<{ reportId: string }>();

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isScrapped, setIsScrapped] = useState(false);
  const [isScrapLoading, setIsScrapLoading] = useState(false);

  // 로그인 체크
  useEffect(() => {
    if (!isLoggedIn) {
      toast.error("로그인이 필요합니다.");
      navigateTo("home");
    }
  }, [isLoggedIn, navigateTo]);

  useEffect(() => {
    if (!reportId) return;

    const loadReport = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const data = await reportService.getReportDetail(reportId);
        setReport(data);
      } catch (err) {
        console.error('Failed to load report:', err);
        setError('보고서를 불러오는데 실패했습니다.');
      } finally {
        setIsLoading(false);
      }
    };

    loadReport();
  }, [reportId]);

  // 스크랩 상태 로드
  useEffect(() => {
    if (!reportId || !isLoggedIn) return;

    const loadScrapStatus = async () => {
      try {
        const scrapped = await reportService.checkScrapStatus(reportId);
        setIsScrapped(scrapped);
      } catch (error) {
        console.error('Failed to check scrap status:', error);
      }
    };

    loadScrapStatus();
  }, [reportId, isLoggedIn]);

  // 스크랩 토글 핸들러
  const handleScrapToggle = async () => {
    if (!reportId) return;

    setIsScrapLoading(true);
    try {
      if (isScrapped) {
        await reportService.unscrapReport(reportId);
        toast.success('스크랩이 취소되었습니다.');
        setIsScrapped(false);
      } else {
        await reportService.scrapReport(reportId);
        toast.success('보고서를 스크랩했습니다.');
        setIsScrapped(true);
      }
    } catch (error) {
      console.error('Failed to toggle scrap:', error);
      toast.error('스크랩 처리 중 오류가 발생했습니다.');
    } finally {
      setIsScrapLoading(false);
    }
  };

  const getStatusBadge = (status: ReportStatus) => {
    switch (status) {
      case 'COMPLETED':
        return <Badge className="bg-green-500 gap-1.5"><CheckCircle className="size-3.5" />완료</Badge>;
      case 'CREATING':
        return <Badge className="bg-blue-500 gap-1.5"><Loader2 className="size-3.5 animate-spin" />생성 중</Badge>;
      case 'FAILED':
        return <Badge variant="destructive" className="gap-1.5"><AlertCircle className="size-3.5" />실패</Badge>;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col">
      <Header />

      <div className="flex-1">
        <div className="max-w-4xl mx-auto px-6 py-12">
          {/* Back Button */}
          <Button
            variant="ghost"
            className="mb-6 gap-2"
            onClick={() => navigateTo("mypage")}
          >
            <ArrowLeft className="size-4" />
            마이페이지로 돌아가기
          </Button>

          {/* Loading State */}
          {isLoading && (
            <Card className="p-12 text-center">
              <Loader2 className="size-12 animate-spin text-blue-500 mx-auto mb-4" />
              <p className="text-gray-500">보고서를 불러오는 중...</p>
            </Card>
          )}

          {/* Error State */}
          {error && !isLoading && (
            <Card className="p-12 text-center border-red-200 bg-red-50">
              <AlertCircle className="size-12 text-red-500 mx-auto mb-4" />
              <p className="text-red-600 font-semibold mb-2">{error}</p>
              <Button variant="outline" onClick={() => navigateTo("mypage")}>
                돌아가기
              </Button>
            </Card>
          )}

          {/* Report Content */}
          {report && !isLoading && !error && (
            <>
              {/* Header */}
              <div className="mb-8">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h1 className="text-3xl font-black text-gray-900 mb-2">
                      면접 분석 보고서
                    </h1>
                    <p className="text-gray-500">
                      {new Date(report.createdAt).toLocaleString('ko-KR', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {getStatusBadge(report.status)}
                    <Button
                      variant={isScrapped ? "default" : "outline"}
                      size="sm"
                      onClick={handleScrapToggle}
                      disabled={isScrapLoading}
                      className="gap-2"
                    >
                      {isScrapLoading ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Bookmark className={`size-4 ${isScrapped ? 'fill-current' : ''}`} />
                      )}
                      {isScrapped ? '스크랩됨' : '스크랩'}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Creating State Message */}
              {report.status === 'CREATING' && (
                <Card className="p-8 mb-8 bg-blue-50 border-blue-200">
                  <div className="flex items-center gap-3">
                    <Loader2 className="size-6 animate-spin text-blue-600" />
                    <div>
                      <h3 className="font-bold text-blue-900">보고서 생성 중입니다</h3>
                      <p className="text-sm text-blue-700">AI가 면접 내용을 분석하고 있습니다. 잠시만 기다려주세요.</p>
                    </div>
                  </div>
                </Card>
              )}

              {/* Failed State Message */}
              {report.status === 'FAILED' && (
                <Card className="p-8 mb-8 bg-red-50 border-red-200">
                  <div className="flex items-center gap-3">
                    <AlertCircle className="size-6 text-red-600" />
                    <div>
                      <h3 className="font-bold text-red-900">보고서 생성에 실패했습니다</h3>
                      <p className="text-sm text-red-700">문제가 지속되면 관리자에게 문의해주세요.</p>
                    </div>
                  </div>
                </Card>
              )}

              {/* Report Chunks */}
              {report.status === 'COMPLETED' && report.chunks.length > 0 && (
                <div className="space-y-6">
                  {report.chunks.map((chunk) => (
                    <Card key={chunk.chunkId} className="p-6 hover:shadow-lg transition-shadow">
                      <div className="mb-4">
                        <Badge variant="outline" className="mb-3">
                          질문 {chunk.order}
                        </Badge>
                        <h3 className="text-xl font-bold text-gray-900 mb-3">
                          {chunk.questionTopic}
                        </h3>
                      </div>

                      {/* Answer */}
                      <div className="mb-4 p-4 bg-gray-50 rounded-lg">
                        <h4 className="text-sm font-bold text-gray-700 mb-2">답변</h4>
                        <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                          {chunk.answer}
                        </p>
                      </div>

                      {/* Feedback */}
                      <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                        <h4 className="text-sm font-bold text-blue-900 mb-2">AI 피드백</h4>
                        <p className="text-blue-800 whitespace-pre-wrap leading-relaxed">
                          {chunk.feedback}
                        </p>
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              {/* Empty State */}
              {report.status === 'COMPLETED' && report.chunks.length === 0 && (
                <Card className="p-12 text-center">
                  <p className="text-gray-500">보고서 내용이 없습니다.</p>
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
}
