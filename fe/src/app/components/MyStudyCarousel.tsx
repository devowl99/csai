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

// Mock data - 실제로는 props나 context에서 가져올 것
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
    // 세션 참여 로직
    navigateTo("interview");
  };

  const handleCreateStudy = () => {
    // 스터디 생성 로직
    navigateTo("lobby");
  };

  // 현재 보여줄 3개의 슬롯 계산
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
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-bold text-gray-900">내 스터디</h2>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              disabled={!hasPrev}
              className="p-2 rounded-full border border-gray-300 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              aria-label="이전"
            >
              <ChevronLeft className="size-5 text-gray-600" />
            </button>
            <button
              onClick={handleNext}
              disabled={!hasNext}
              className="p-2 rounded-full border border-gray-300 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              aria-label="다음"
            >
              <ChevronRight className="size-5 text-gray-600" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {visibleSlots.map((study, index) => (
            <div key={study?.id || `empty-${index}`}>
              {study ? (
                <Card className="p-6 hover:shadow-lg transition-shadow h-full flex flex-col">
                  <div className="flex-1">
                    <div className="mb-4">
                      <span className="inline-block px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium mb-3">
                        {study.category}
                      </span>
                      <h3 className="font-bold text-lg text-gray-900 mb-2">
                        {study.title}
                      </h3>
                    </div>

                    <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Users className="size-4" />
                        <span>{study.participants}/{study.maxParticipants}명</span>
                      </div>
                    </div>

                    {study.isSessionActive ? (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
                        <div className="flex items-center gap-2">
                          <div className="relative flex items-center">
                            <Video className="size-4 text-green-700" />
                            <span className="absolute -top-1 -right-1 flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                            </span>
                          </div>
                          <p className="text-sm text-green-800 font-medium">
                            세션 진행 중
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 mb-4">
                        <div className="flex items-center gap-2">
                          <Video className="size-4 text-gray-500" />
                          <p className="text-sm text-gray-600">
                            세션 대기 중
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <Button 
                    className="w-full mt-auto"
                    onClick={() => handleJoinSession(study.id)}
                  >
                    세션 참여하기
                  </Button>
                </Card>
              ) : (
                <Card 
                  className="p-6 h-full flex items-center justify-center cursor-pointer hover:shadow-lg transition-all border-2 border-dashed border-gray-300 bg-gradient-to-br from-gray-50 to-white relative overflow-hidden group"
                  onClick={handleCreateStudy}
                  style={{
                    backgroundImage: `repeating-linear-gradient(
                      45deg,
                      transparent,
                      transparent 10px,
                      rgba(0, 0, 0, 0.03) 10px,
                      rgba(0, 0, 0, 0.03) 20px
                    )`
                  }}
                >
                  <div className="flex flex-col items-center justify-center text-gray-400 group-hover:text-blue-600 transition-colors">
                    <div className="size-16 rounded-full border-2 border-dashed border-current flex items-center justify-center mb-3 group-hover:border-solid">
                      <Plus className="size-8" />
                    </div>
                    <p className="text-sm font-medium">새 스터디 만들기</p>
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