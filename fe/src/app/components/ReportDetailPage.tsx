import { useNavigation } from "@/app/contexts/NavigationContext";
import { useEffect } from "react";

export function ReportDetailPage({ isLoggedIn, setIsLoggedIn }: { isLoggedIn: boolean; setIsLoggedIn: (value: boolean) => void }) {
  const { navigateTo } = useNavigation();

  // 로그인 체크 - 로그인하지 않은 경우 홈으로 리다이렉트
  useEffect(() => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      navigateTo("home");
    }
  }, [isLoggedIn, navigateTo]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} />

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
            <span>•</span>
            <span>{MOCK_REPORT.sessionInfo.participantCount}명 참여</span>
          </div>
        </div>
      </div>

      {/* Single Page Report */}
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="bg-white rounded-lg shadow-sm border p-8 space-y-8">
          {/* Participants */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Users className="size-5 text-purple-600" />
              <h2 className="text-lg font-bold text-gray-900">참여자</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {MOCK_REPORT.sessionInfo.participants.map((participant, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-lg"
                >
                  <Avatar className="size-5">
                    <AvatarFallback
                      className={
                        participant === "나"
                          ? "bg-blue-600 text-white text-xs"
                          : "bg-gray-200 text-xs"
                      }
                    >
                      {participant.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium text-gray-700">
                    {participant}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <Separator />

          {/* Study Topics */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="size-5 text-blue-600" />
              <h2 className="text-lg font-bold text-gray-900">다룬 주제</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {MOCK_REPORT.studyTopics.map((topic, index) => (
                <Badge
                  key={index}
                  variant="outline"
                  className="text-sm px-3 py-1"
                >
                  {topic}
                </Badge>
              ))}
            </div>
          </section>

          <Separator />

          {/* Key Concepts */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Lightbulb className="size-5 text-yellow-600" />
              <h2 className="text-lg font-bold text-gray-900">주요 개념 정리</h2>
            </div>
            <div className="space-y-4">
              {MOCK_REPORT.keyConceptsSummary.map((item, index) => (
                <div key={index}>
                  <h3 className="font-semibold text-gray-900 mb-2 text-sm">
                    {item.topic}
                  </h3>
                  <ul className="space-y-1.5">
                    {item.concepts.map((concept, idx) => (
                      <li
                        key={idx}
                        className="flex gap-2 text-sm text-gray-700 pl-2"
                      >
                        <span className="text-blue-600 font-bold">•</span>
                        <span>{concept}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <Separator />

          {/* Question Discussions */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <MessageSquare className="size-5 text-green-600" />
              <h2 className="text-lg font-bold text-gray-900">토론 내용</h2>
            </div>
            <div className="space-y-6">
              {MOCK_REPORT.questionDiscussions.map((discussion, index) => (
                <div key={index} className="space-y-3">
                  <div>
                    <Badge variant="outline" className="mb-2">질문 {index + 1}</Badge>
                    <h3 className="font-semibold text-gray-900 text-sm">
                      {discussion.question}
                    </h3>
                  </div>

                  <div className="space-y-4 pl-4 border-l-2 border-gray-200">
                    {discussion.participants.map((participant, pIndex) => (
                      <div key={pIndex} className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Avatar className="size-6">
                            <AvatarFallback
                              className={
                                participant.name === "나"
                                  ? "bg-blue-600 text-white text-xs"
                                  : "bg-gray-200 text-xs"
                              }
                            >
                              {participant.name.charAt(0)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium text-sm text-gray-900">
                            {participant.name}
                          </span>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-lg">
                          <p className="text-sm text-gray-700">
                            {participant.answer}
                          </p>
                        </div>

                        {participant.feedbackReceived.length > 0 && (
                          <div className="pl-6 space-y-2">
                            {participant.feedbackReceived.map(
                              (feedback, fIndex) => (
                                <div
                                  key={fIndex}
                                  className="bg-blue-50 p-2 rounded border border-blue-200"
                                >
                                  <p className="text-xs font-medium text-blue-700">
                                    💬 {feedback.from}
                                  </p>
                                  <p className="text-sm text-gray-700">
                                    {feedback.feedback}
                                  </p>
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}