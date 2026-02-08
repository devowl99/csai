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
  MessageSquare,
  Bot,
  User,
  Quote,
  Users,
  Clock,
  FileText,
  Target,
  Smile,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { reportService } from "@/services/reportService";
import type { ReportDetail, ReportStatus, ReportChunk } from "@/types/api";

export function ReportDetailPage() {
  const { navigateTo } = useNavigation();
  const { isLoggedIn } = useAuth();
  const { reportId } = useParams<{ reportId: string }>();

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedCards, setExpandedCards] = useState<Set<number>>(new Set());

  // 로그인 체크
  useEffect(() => {
    if (!isLoggedIn) {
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



  const toggleCard = (chunkId: number) => {
    setExpandedCards(prev => {
      const newSet = new Set(prev);
      if (newSet.has(chunkId)) {
        newSet.delete(chunkId);
      } else {
        newSet.add(chunkId);
      }
      return newSet;
    });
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

  // 감정 그래프 렌더링 (emotionScores: number[] 배열 처리)
  const renderEmotionGraph = (emotionScores: number[]) => {
    if (!emotionScores || emotionScores.length === 0) return null;

    // sentiment 값에 1000을 곱하고 -1~1 범위로 클리핑
    const scaledScores = emotionScores.map(score => Math.max(-1, Math.min(1, score * 1000)));

    const width = 600;
    const height = 200;
    const padding = { top: 20, right: 20, bottom: 20, left: 80 };
    const graphWidth = width - padding.left - padding.right;
    const graphHeight = height - padding.top - padding.bottom;

    // X축: 배열 인덱스 (0, 1, 2, ...)
    const maxIndex = scaledScores.length - 1;
    const minIndex = 0;

    // Y축: confidence (-1 ~ 1)
    const yMin = -1;
    const yMax = 1;

    // 좌표 변환 함수
    const getX = (index: number) => {
      if (maxIndex === 0) return graphWidth / 2;
      return (index / maxIndex) * graphWidth;
    };

    const getY = (confidence: number) => {
      return graphHeight - ((confidence - yMin) / (yMax - yMin)) * graphHeight;
    };

    // SVG Path 생성
    const pathData = scaledScores
      .map((confidence, index) => {
        const x = getX(index);
        const y = getY(confidence);
        return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
      })
      .join(' ');

    // 영역 채우기를 위한 Path
    const areaPathData =
      `M ${getX(0)} ${getY(0)} ` + // 시작점 (0에서 시작)
      scaledScores.map((confidence, index) =>
        `L ${getX(index)} ${getY(confidence)}`
      ).join(' ') +
      ` L ${getX(scaledScores.length - 1)} ${getY(0)} Z`; // 0으로 마감

    return (
      <div className="w-full overflow-x-auto">
        <svg
          width={width}
          height={height}
          className="mx-auto"
          style={{ minWidth: '400px' }}
        >
          {/* 배경 영역 구분 (망설임, 차분함, 자신감) */}
          <rect
            x={padding.left}
            y={padding.top}
            width={graphWidth}
            height={graphHeight / 2}
            fill="#FEE2E2"
            opacity={0.2}
          />
          <rect
            x={padding.left}
            y={padding.top + graphHeight / 2}
            width={graphWidth}
            height={graphHeight / 2}
            fill="#DBEAFE"
            opacity={0.2}
          />

          {/* Y축 기준선 */}
          <line
            x1={padding.left}
            y1={padding.top + getY(1)}
            x2={padding.left + graphWidth}
            y2={padding.top + getY(1)}
            stroke="#10B981"
            strokeWidth={1}
            strokeDasharray="4 2"
            opacity={0.3}
          />
          <line
            x1={padding.left}
            y1={padding.top + getY(0)}
            x2={padding.left + graphWidth}
            y2={padding.top + getY(0)}
            stroke="#6B7280"
            strokeWidth={1.5}
            strokeDasharray="4 2"
            opacity={0.5}
          />
          <line
            x1={padding.left}
            y1={padding.top + getY(-1)}
            x2={padding.left + graphWidth}
            y2={padding.top + getY(-1)}
            stroke="#EF4444"
            strokeWidth={1}
            strokeDasharray="4 2"
            opacity={0.3}
          />

          {/* 영역 채우기 (그라데이션) */}
          <defs>
            <linearGradient id="emotion-gradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#10B981" stopOpacity={0.3} />
              <stop offset="50%" stopColor="#6B7280" stopOpacity={0.1} />
              <stop offset="100%" stopColor="#EF4444" stopOpacity={0.3} />
            </linearGradient>
          </defs>
          <path
            d={areaPathData}
            fill="url(#emotion-gradient)"
            transform={`translate(${padding.left}, ${padding.top})`}
          />

          {/* 메인 라인 */}
          <path
            d={pathData}
            fill="none"
            stroke="#4F46E5"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            transform={`translate(${padding.left}, ${padding.top})`}
          />

          {/* 데이터 포인트 제거 (점 표시 안함) */}

          {/* Y축 라벨 */}
          <text
            x={padding.left - 10}
            y={padding.top + getY(1)}
            textAnchor="end"
            alignmentBaseline="middle"
            className="text-xs font-semibold fill-green-600"
          >
            자신감
          </text>
          <text
            x={padding.left - 10}
            y={padding.top + getY(0)}
            textAnchor="end"
            alignmentBaseline="middle"
            className="text-xs font-semibold fill-gray-600"
          >
            차분함
          </text>
          <text
            x={padding.left - 10}
            y={padding.top + getY(-1)}
            textAnchor="end"
            alignmentBaseline="middle"
            className="text-xs font-semibold fill-red-600"
          >
            망설임
          </text>
        </svg>
      </div>
    );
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
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    {getStatusBadge(report.status)}
                  </div>
                  <h1 className="text-3xl md:text-4xl font-black text-gray-900 mb-4 tracking-tight">
                    화상 스터디 분석 보고서
                  </h1>

                  {/* 메타 정보 */}
                  <div className="space-y-2">
                    {report.groupName && (
                      <div className="flex items-center gap-2 text-gray-700">
                        <Users className="size-5 text-blue-600" />
                        <span className="font-semibold text-lg">{report.groupName}</span>
                      </div>
                    )}
                    {report.createdAt && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <Clock className="size-4" />
                        <span className="text-sm">
                          분석 생성: {(() => {
                            const dateStr = report.createdAt;
                            const normalizedDate = (dateStr && !dateStr.endsWith('Z')) ? `${dateStr}Z` : dateStr;
                            return new Date(normalizedDate).toLocaleDateString('ko-KR', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            });
                          })()}
                        </span>
                      </div>
                    )}
                  </div>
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
                </div>
              )}

              {/* Status Messages */}
              {report.status === 'CREATING' && (
                <Card className="p-10 text-center border-blue-200 bg-blue-50/50 mb-8">
                  <Loader2 className="size-10 animate-spin text-blue-600 mx-auto mb-4" />
                  <h3 className="font-bold text-xl text-blue-900 mb-2">보고서를 생성하고 있습니다</h3>
                  <p className="text-blue-700">AI가 화상 스터디 내용을 정밀하게 분석 중입니다.<br />잠시만 기다려주시면 분석이 완료됩니다.</p>
                </Card>
              )}

              {report.status === 'FAILED' && (
                <Card className="p-10 text-center border-red-200 bg-red-50/50 mb-8">
                  <AlertCircle className="size-10 text-red-600 mx-auto mb-4" />
                  <h3 className="font-bold text-xl text-red-900 mb-2">분석에 실패했습니다</h3>
                  <p className="text-red-700">일시적인 오류일 수 있습니다. 나중에 다시 확인해주세요.</p>
                </Card>
              )}

              {/* Chunks List - Accordion Style */}
              {report.status === 'COMPLETED' && (
                <div className="space-y-4">
                  {report.chunks.map((chunk) => (
                    <div key={chunk.chunkId} className="break-inside-avoid">
                      <Card className="overflow-hidden border-gray-200 shadow-sm transition-shadow print:shadow-none print:border">
                        {/* Card Header - Always Visible */}
                        <button
                          onClick={() => toggleCard(chunk.chunkId)}
                          className="w-full p-6 flex items-center justify-between gap-4 bg-gradient-to-r from-gray-50 to-white hover:from-gray-100 hover:to-gray-50 transition-colors print:cursor-default print:hover:from-gray-50"
                        >
                          <div className="flex items-center gap-4 flex-1 min-w-0 pr-2">
                            <div className="flex items-center justify-center w-10 h-10 min-w-10 min-h-10 shrink-0 rounded-full bg-gradient-to-br from-blue-600 to-blue-700 text-white font-bold text-sm shadow-md">
                              Q{chunk.order}
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 text-left break-words">
                              {chunk.questionTopic}
                            </h3>
                          </div>
                          <div className="print:hidden shrink-0">
                            {expandedCards.has(chunk.chunkId) ? (
                              <ChevronUp className="size-5 text-gray-400" />
                            ) : (
                              <ChevronDown className="size-5 text-gray-400" />
                            )}
                          </div>
                        </button>

                        {/* Card Body - Expandable */}
                        {(expandedCards.has(chunk.chunkId) || typeof window !== 'undefined' && window.matchMedia('print').matches) && (
                          <div className="border-t border-gray-100">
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

                            {/* Summary */}
                            {chunk.summary && (
                              <div className="p-6 md:p-8 bg-amber-50/30 border-b border-gray-100">
                                <div className="flex gap-4">
                                  <div className="flex-shrink-0 mt-1">
                                    <div className="size-10 rounded-full bg-amber-100 flex items-center justify-center border border-amber-200">
                                      <FileText className="size-5 text-amber-600" />
                                    </div>
                                  </div>
                                  <div className="flex-1">
                                    <p className="text-xs font-bold text-amber-700 uppercase tracking-wide mb-2 flex items-center gap-1">
                                      <FileText className="size-3" />
                                      답변 요약
                                    </p>
                                    <p className="text-gray-800 leading-relaxed">{chunk.summary}</p>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* AI Feedback */}
                            <div className="p-6 md:p-8 bg-slate-50 border-b border-gray-100 relative overflow-hidden">
                              {/* Decorative Background Icon */}
                              <Bot className="absolute -right-6 -bottom-6 size-32 text-slate-100 opacity-50 rotate-12 pointer-events-none" />

                              <div className="flex gap-4 relative z-10">
                                <div className="flex-shrink-0 mt-1">
                                  <div className="size-10 rounded-full bg-blue-100 flex items-center justify-center border border-blue-200 shadow-sm">
                                    <Bot className="size-5 text-blue-600" />
                                  </div>
                                </div>
                                <div className="flex-1 space-y-4">
                                  {/* 의도 분석 (Intent) */}
                                  {chunk.intent && (
                                    <div className="mb-4">
                                      <p className="text-xs font-bold text-emerald-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                                        <Target className="size-3" />
                                        의도 분석
                                      </p>
                                      <p className="text-slate-700 leading-relaxed">{chunk.intent}</p>
                                    </div>
                                  )}

                                  {/* AI 피드백 내용 */}
                                  <div>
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
                            </div>



                            {/* Emotion Graph */}
                            {chunk.emotionScores && chunk.emotionScores.length > 0 && (
                              <div className="p-6 md:p-8 bg-gradient-to-br from-indigo-50/30 to-pink-50/30">
                                <div className="flex gap-4">
                                  <div className="flex-shrink-0 mt-1">
                                    <div className="size-10 rounded-full bg-gradient-to-br from-indigo-100 to-pink-100 flex items-center justify-center border border-indigo-200">
                                      <Smile className="size-5 text-indigo-600" />
                                    </div>
                                  </div>
                                  <div className="flex-1">
                                    <p className="text-xs font-bold text-indigo-700 uppercase tracking-wide mb-4 flex items-center gap-1">
                                      <Smile className="size-3" />
                                      감정 분석 그래프
                                    </p>
                                    {renderEmotionGraph(chunk.emotionScores)}
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Speech Analysis (발화 분석) */}
                            {(chunk.pause || chunk.silence) && (
                              <div className="p-6 md:p-8 bg-gradient-to-br from-yellow-50/30 to-orange-50/30">
                                <div className="flex gap-4">
                                  <div className="flex-shrink-0 mt-1">
                                    <div className="size-10 rounded-full bg-gradient-to-br from-yellow-100 to-orange-100 flex items-center justify-center border border-yellow-200">
                                      <Clock className="size-5 text-yellow-600" />
                                    </div>
                                  </div>
                                  <div className="flex-1">
                                    <p className="text-xs font-bold text-yellow-700 uppercase tracking-wide mb-4 flex items-center gap-1">
                                      <Clock className="size-3" />
                                      발화 분석
                                    </p>
                                    <div className="space-y-4">
                                      {chunk.pause && (
                                        <div className="flex items-start gap-3">
                                          <div className="size-8 rounded-full bg-yellow-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                            <Clock className="size-4 text-yellow-600" />
                                          </div>
                                          <div className="flex-1">
                                            <p className="text-xs font-semibold text-yellow-700 mb-1">정적 구간</p>
                                            <p className="text-sm text-gray-800 leading-relaxed">{chunk.pause}</p>
                                          </div>
                                        </div>
                                      )}

                                      {chunk.silence && (
                                        <div className="flex items-start gap-3">
                                          <div className="size-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                            <MessageSquare className="size-4 text-orange-600" />
                                          </div>
                                          <div className="flex-1">
                                            <p className="text-xs font-semibold text-orange-700 mb-1">침묵 비율</p>
                                            <p className="text-sm text-gray-800 leading-relaxed">{chunk.silence}</p>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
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
