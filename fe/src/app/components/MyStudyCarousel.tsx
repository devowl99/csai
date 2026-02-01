import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Users, Video } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Card } from "@/app/components/ui/card";
import { useNavigation } from "@/app/contexts/NavigationContext";

interface Study {
  id: string;
  title: string;
  category: string;
  participants: number;
  maxParticipants: number;
  isSessionActive: boolean;
}

const mockStudies: Study[] = [
  {
    id: "1",
    title: "백엔드 개발 면접 준비",
    category: "백엔드",
    participants: 3,
    maxParticipants: 4,
    isSessionActive: true
  },
  {
    id: "2",
    title: "프론트엔드 기술 면접",
    category: "프론트엔드",
    participants: 4,
    maxParticipants: 4,
    isSessionActive: false
  }
];

export function MyStudyCarousel() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const { navigateTo } = useNavigation();
  const studies = mockStudies;

  const handlePrev = () => {
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    const maxIndex = Math.ceil(studies.length / 3);
    setCurrentIndex((prev) => Math.min(maxIndex, prev + 1));
  };

  const handleJoinSession = (studyId: string) => {
    navigateTo("interview");
  };

  const handleCreateStudy = () => {
    navigateTo("lobby");
  };

  const visibleSlots = [];
  const startIdx = currentIndex * 3;
  
  for (let i = 0; i < 3; i++) {
    const study = studies[startIdx + i];
    visibleSlots.push(study || null);
  }

  const hasNext = startIdx + 3 < studies.length;
  const hasPrev = currentIndex > 0;

  return (
    <section className="py-12 bg-white">
      {/* [변경 포인트] max-w-6xl 적용 */}
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">내 스터디</h2>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              disabled={!hasPrev}
              className="p-2 rounded-full border border-gray-200 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              aria-label="이전"
            >
              <ChevronLeft className="size-5 text-gray-600" />
            </button>
            <button
              onClick={handleNext}
              disabled={!hasNext}
              className="p-2 rounded-full border border-gray-200 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              aria-label="다음"
            >
              <ChevronRight className="size-5 text-gray-600" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {visibleSlots.map((study, index) => (
            <div key={study?.id || `empty-${index}`} className="h-full">
              {study ? (
                <Card className="p-7 hover:shadow-xl transition-all duration-300 h-full flex flex-col border-gray-100">
                  <div className="flex-1">
                    <div className="mb-5">
                      <span className="inline-block px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-bold mb-4">
                        {study.category}
                      </span>
                      <h3 className="font-black text-xl text-gray-900 mb-3 leading-snug">
                        {study.title}
                      </h3>
                    </div>

                    <div className="space-y-2 mb-6">
                      <div className="flex items-center gap-2 text-sm text-gray-600 font-medium">
                        <Users className="size-4 text-gray-400" />
                        <span>{study.participants}/{study.maxParticipants}명 참여 중</span>
                      </div>
                    </div>

                    {study.isSessionActive ? (
                      <div className="bg-green-50 border border-green-100 rounded-xl p-4 mb-6">
                        <div className="flex items-center gap-2">
                          <div className="relative flex items-center">
                            <Video className="size-4 text-green-600" />
                            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                            </span>
                          </div>
                          <p className="text-sm text-green-700 font-bold">
                            면접 세션 진행 중
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-gray-50 border border-gray-100 rounded-xl p-4 mb-6">
                        <div className="flex items-center gap-2 text-gray-500">
                          <Video className="size-4" />
                          <p className="text-sm font-semibold">
                            세션 대기 중
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <Button 
                    className="w-full mt-auto font-bold h-11"
                    onClick={() => handleJoinSession(study.id)}
                  >
                    세션 입장하기
                  </Button>
                </Card>
              ) : (
                <Card 
                  className="p-6 h-full min-h-[250px] flex items-center justify-center cursor-pointer hover:shadow-xl transition-all border-2 border-dashed border-gray-200 bg-gray-50/50 group"
                  onClick={handleCreateStudy}
                >
                  <div className="flex flex-col items-center justify-center text-gray-400 group-hover:text-blue-500 transition-colors">
                    <div className="size-16 rounded-full border-2 border-dashed border-current flex items-center justify-center mb-4 group-hover:border-solid">
                      <Plus className="size-8" />
                    </div>
                    <p className="text-sm font-bold tracking-tight">새 스터디 만들기</p>
                  </div>
                </Card>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}