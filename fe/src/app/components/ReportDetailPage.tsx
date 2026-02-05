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
  Bookmark,
  Printer,
  Calendar,
  MessageSquare,
  Bot,
  User,
  Quote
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

  const handlePrint = () => {
    window.print();
  };

  const getStatusBadge = (status: ReportStatus) => {
    switch (status) {
      case 'COMPLETED':
        return <Badge className="bg-green-500 gap-1.5 px-3 py-1"><CheckCircle className="size-3.5" />분석 완료</Badge>;
      case 'CREATING':
        return <Badge className="bg-blue-500 gap-1.5 px-3 py-1"><Loader2 className="size-3.5 animate-spin" />AI 분석 중</Badge>;
      case 'FAILED':
        return <Badge variant="destructive" className="gap-1.5 px-3 py-1"><AlertCircle className="size-3.5" />분석 실패</Badge>;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col print:bg-white">
      <div className="print:hidden">
        <Header />
      </div>

      <div className="flex-1">
        <div className="max-w-5xl mx-auto px-6 py-12 print:px-0 print:py-0 print:max-w-none">
          {/* Back Button */}
          <div className="print:hidden">
            <Button
              variant="ghost"
              className="mb-6 gap-2 text-gray-500 hover:text-gray-900"
              onClick={() => navigateTo("mypage")}
            >
              <ArrowLeft className="size-4" />
              마이페이지로 돌아가기
            </Button>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="size-12 animate-spin text-blue-500 mb-4" />
              <p className="text-gray-500 font-medium">보고서를 불러오는 중입니다...</p>
            </div>
          )}

          {/* Error State */}
          {error && !isLoading && (
            <Card className="p-12 text-center border-red-200 bg-red-50">
              <AlertCircle className="size-12 text-red-500 mx-auto mb-4" />
              <p className="text-red-900 font-bold mb-2 text-lg">오류가 발생했습니다</p>
              <p className="text-red-600 mb-6">{error}</p>
              <Button variant="outline" onClick={() => navigateTo("mypage")}>
                돌아가기
              </Button>
            </Card>
          )}

          {/* Report Content */}
          {report && !isLoading && !error && (
            <div className="print:w-full">
              {/* Header Section */}
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-8 print:mb-6">
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    {getStatusBadge(report.status)}
                    <span className="text-sm text-gray-500 font-medium flex items-center gap-1.5">
                      <Calendar className="size-3.5" />
                      {new Date(report.createdAt).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </span>
                  </div>
                  <h1 className="text-3xl md:text-4xl font-black text-gray-900 mb-2 tracking-tight">
                    면접 분석 보고서
                  </h1>
                  <p className="text-gray-500 text-lg">
                    AI가 분석한 화상 스터디의 상세 리포트입니다.
                  </p>
                </div>

                <div className="flex items-center gap-3 print:hidden">
                  <Button
                    variant="outline"
                    className="gap-2"
                    onClick={handlePrint}
                  >
                    <Printer className="size-4" />
                    인쇄 / PDF 저장
                  </Button>
                  <Button
                    variant={isScrapped ? "default" : "outline"}
                    className={isScrapped ? "gap-2 bg-blue-600 hover:bg-blue-700" : "gap-2"}
                    onClick={handleScrapToggle}
                    disabled={isScrapLoading}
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

              {/* Summary Cards */}
              {report.status === 'COMPLETED' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-10 print:mb-8">
                  <Card className="p-6 border-none shadow-sm ring-1 ring-gray-100 bg-white">
                    <div className="flex items-center gap-4">
                      <div className="p-3 rounded-full bg-blue-50 text-blue-600">
                        <MessageSquare className="size-6" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-500 mb-1">총 분석 질문</p>
                        <p className="text-2xl font-black text-gray-900">{report.chunks.length}개</p>
                      </div>
                    </div>
                  </Card>
                  {/* duration 정보가 있다면 여기에 추가 가능 */}
                </div>
              )}

              {/* Status Messages */}
              {report.status === 'CREATING' && (
                <Card className="p-10 text-center border-blue-200 bg-blue-50/50 mb-8">
                  <Loader2 className="size-10 animate-spin text-blue-600 mx-auto mb-4" />
                  <h3 className="font-bold text-xl text-blue-900 mb-2">보고서를 생성하고 있습니다</h3>
                  <p className="text-blue-700">AI가 면접 내용을 정밀하게 분석 중입니다.<br />잠시만 기다려주시면 분석이 완료됩니다.</p>
                </Card>
              )}

              {report.status === 'FAILED' && (
                <Card className="p-10 text-center border-red-200 bg-red-50/50 mb-8">
                  <AlertCircle className="size-10 text-red-600 mx-auto mb-4" />
                  <h3 className="font-bold text-xl text-red-900 mb-2">분석에 실패했습니다</h3>
                  <p className="text-red-700">일시적인 오류일 수 있습니다. 나중에 다시 확인해주세요.</p>
                </Card>
              )}

              {/* Chunks List */}
              {report.status === 'COMPLETED' && (
                <div className="space-y-8">
                  {report.chunks.map((chunk, index) => (
                    <div key={chunk.chunkId} className="break-inside-avoid">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="flex items-center justify-center size-8 rounded-full bg-gray-900 text-white font-bold text-sm">
                          Q{chunk.order}
                        </div>
                        <h3 className="text-xl font-bold text-gray-900">
                          {chunk.questionTopic}
                        </h3>
                      </div>

                      <Card className="overflow-hidden border-gray-200 shadow-sm print:shadow-none print:border">
                        {/* User Answer */}
                        <div className="p-6 md:p-8 bg-white border-b border-gray-100">
                          <div className="flex gap-4">
                            <div className="flex-shrink-0 mt-1">
                              <div className="size-10 rounded-full bg-gray-100 flex items-center justify-center border border-gray-200">
                                <User className="size-5 text-gray-500" />
                              </div>
                            </div>
                            <div className="flex-1">
                              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 flex items-center gap-1">
                                <Quote className="size-3" />
                                답변 내용
                              </p>
                              <div className="prose prose-gray max-w-none text-gray-800 leading-relaxed whitespace-pre-wrap">
                                {chunk.answer}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* AI Feedback */}
                        <div className="p-6 md:p-8 bg-slate-50 relative overflow-hidden">
                          {/* Decorative Background Icon */}
                          <Bot className="absolute -right-6 -bottom-6 size-32 text-slate-100 opacity-50 rotate-12 pointer-events-none" />

                          <div className="flex gap-4 relative z-10">
                            <div className="flex-shrink-0 mt-1">
                              <div className="size-10 rounded-full bg-blue-100 flex items-center justify-center border border-blue-200 shadow-sm">
                                <Bot className="size-5 text-blue-600" />
                              </div>
                            </div>
                            <div className="flex-1">
                              <p className="text-xs font-bold text-blue-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                                <MessageSquare className="size-3" />
                                AI 피드백
                              </p>
                              <div className="prose prose-blue max-w-none text-slate-800 leading-relaxed whitespace-pre-wrap">
                                {chunk.feedback}
                              </div>
                            </div>
                          </div>
                        </div>
                      </Card>
                    </div>
                  ))}

                  {report.chunks.length === 0 && (
                    <div className="text-center py-20 bg-gray-50 rounded-2xl border border-dashed border-gray-300">
                      <p className="text-gray-500 font-medium">분석된 내용이 없습니다.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="print:hidden">
        <Footer />
      </div>
    </div>
  );
}
