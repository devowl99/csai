import { useState } from "react";
import { Card } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Building2,
  Users,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useNavigation } from "@/app/contexts/NavigationContext";

interface RecruitEvent {
  id: string;
  company: string;
  position: string;
  startDate: Date;
  deadline: string;
  deadlineDate: Date;
  category: string;
  color: string;
}

// Mock data for IT company recruitment schedules
const mockRecruitEvents: RecruitEvent[] = [
  {
    id: "1",
    company: "네이버",
    position: "백엔드 개발자",
    startDate: new Date(2026, 0, 28),
    deadline: "2026-02-15",
    deadlineDate: new Date(2026, 1, 15),
    category: "Backend",
    color: "bg-green-500",
  },
  {
    id: "2",
    company: "카카오",
    position: "프론트엔드 개발자",
    startDate: new Date(2026, 0, 25),
    deadline: "2026-02-10",
    deadlineDate: new Date(2026, 1, 10),
    category: "Frontend",
    color: "bg-yellow-500",
  },
  {
    id: "3",
    company: "삼성전자",
    position: "AI 엔지니어",
    startDate: new Date(2026, 0, 30),
    deadline: "2026-02-20",
    deadlineDate: new Date(2026, 1, 20),
    category: "AI/ML",
    color: "bg-blue-500",
  },
  {
    id: "4",
    company: "라인",
    position: "풀스택 개발자",
    startDate: new Date(2026, 0, 27),
    deadline: "2026-02-05",
    deadlineDate: new Date(2026, 1, 5),
    category: "Fullstack",
    color: "bg-purple-500",
  },
  {
    id: "5",
    company: "쿠팡",
    position: "데이터 엔지니어",
    startDate: new Date(2026, 0, 29),
    deadline: "2026-02-12",
    deadlineDate: new Date(2026, 1, 12),
    category: "Data",
    color: "bg-red-500",
  },
  {
    id: "6",
    company: "토스",
    position: "프론트엔드 개발자",
    startDate: new Date(2026, 0, 25),
    deadline: "2026-02-08",
    deadlineDate: new Date(2026, 1, 8),
    category: "Frontend",
    color: "bg-blue-600",
  },
  {
    id: "7",
    company: "우아한형제들",
    position: "백엔드 개발자",
    startDate: new Date(2026, 0, 28),
    deadline: "2026-02-18",
    deadlineDate: new Date(2026, 1, 18),
    category: "Backend",
    color: "bg-teal-500",
  },
  {
    id: "8",
    company: "당근마켓",
    position: "모바일 개발자",
    startDate: new Date(2026, 0, 27),
    deadline: "2026-02-14",
    deadlineDate: new Date(2026, 1, 14),
    category: "Mobile",
    color: "bg-orange-500",
  },
  {
    id: "9",
    company: "야놀자",
    position: "DevOps 엔지니어",
    startDate: new Date(2026, 0, 29),
    deadline: "2026-02-11",
    deadlineDate: new Date(2026, 1, 11),
    category: "DevOps",
    color: "bg-pink-500",
  },
  {
    id: "10",
    company: "NC소프트",
    position: "게임 서버 개발자",
    startDate: new Date(2026, 0, 30),
    deadline: "2026-02-16",
    deadlineDate: new Date(2026, 1, 16),
    category: "Backend",
    color: "bg-indigo-500",
  },
];

export function RecruitCalendar() {
  const { navigateTo } = useNavigation();
  const [currentDate, setCurrentDate] = useState(
    new Date(2026, 0, 1),
  ); // January 2026
  const [selectedDate, setSelectedDate] = useState<Date | null>(
    null,
  );
  const [showAllNews, setShowAllNews] = useState(false);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const startDate = new Date(firstDayOfMonth);
  startDate.setDate(startDate.getDate() - startDate.getDay());

  const days = [];
  const currentDay = new Date(startDate);

  for (let i = 0; i < 42; i++) {
    days.push(new Date(currentDay));
    currentDay.setDate(currentDay.getDate() + 1);
  }

  const getEventsForDate = (date: Date) => {
    const startEvents = mockRecruitEvents
      .filter(
        (event) =>
          event.startDate.getDate() === date.getDate() &&
          event.startDate.getMonth() === date.getMonth() &&
          event.startDate.getFullYear() === date.getFullYear(),
      )
      .map((event) => ({ ...event, type: "start" as const }));

    const endEvents = mockRecruitEvents
      .filter(
        (event) =>
          event.deadlineDate.getDate() === date.getDate() &&
          event.deadlineDate.getMonth() === date.getMonth() &&
          event.deadlineDate.getFullYear() ===
            date.getFullYear(),
      )
      .map((event) => ({ ...event, type: "end" as const }));

    return [...startEvents, ...endEvents];
  };

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const selectedEvents = selectedDate
    ? getEventsForDate(selectedDate)
    : mockRecruitEvents;

  // 전체 채용 속보에서만 최대 6개로 제한 (날짜 선택 시에는 제한 없음)
  const displayedEvents =
    !selectedDate && !showAllNews
      ? selectedEvents.slice(0, 6)
      : selectedEvents;
  const hasMoreEvents =
    !selectedDate && selectedEvents.length > 6;

  return (
    <section id="calendar" className="py-20 bg-gray-50">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 mb-4">
            <Calendar className="size-8 text-blue-600" />
          </div>
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            채용 달력
          </h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            IT 직군 주요 기업의 채용 일정을 확인하고, 관심있는
            직무의 스터디 그룹에 바로 참여하세요.
          </p>
        </div>

        {/* Event List - 채용 속보를 먼저 표시 */}
        <div className="max-w-7xl mx-auto mb-8">
          <Card className="p-6">
            <h3 className="font-bold text-xl mb-6 flex items-center gap-2">
              <Building2 className="size-6 text-blue-600" />
              {selectedDate
                ? `${selectedDate.getMonth() + 1}월 ${selectedDate.getDate()}일 채용 속보`
                : "전체 채용 속보"}
            </h3>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {displayedEvents.length === 0 ? (
                <div className="col-span-full text-center py-12 text-gray-500">
                  해당 날짜에 채용 공고가 없습니다.
                </div>
              ) : (
                displayedEvents.map((event) => (
                  <div
                    key={event.id}
                    className="p-4 border rounded-lg hover:shadow-md transition-shadow bg-white"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-10 h-10 rounded-full ${event.color} flex items-center justify-center text-white font-bold text-sm flex-shrink-0`}
                        >
                          {event.company.charAt(0)}
                        </div>
                        <div>
                          <h4 className="font-bold text-gray-900">
                            {event.company}
                          </h4>
                          <p className="text-sm text-gray-600">
                            {event.position}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <Badge
                        variant="secondary"
                        className="text-xs"
                      >
                        {event.category}
                      </Badge>
                      <span className="text-xs text-gray-500">
                        마감: {event.deadline}
                      </span>
                    </div>

                    <Button
                      size="sm"
                      className="w-full gap-2"
                      variant="outline"
                      onClick={() => navigateTo("lobby")}
                    >
                      <Users className="size-4" />
                      스터디 그룹 찾기
                    </Button>
                  </div>
                ))
              )}
            </div>

            {/* 더 많은 채용 공고 보기 버튼 */}
            {hasMoreEvents && (
              <div className="text-center mt-4">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowAllNews(!showAllNews)}
                >
                  {showAllNews ? "숨기기" : "더 보기"}
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* Calendar - 채용 달력을 아래로 이동 */}
        <div className="max-w-7xl mx-auto">
          <Card className="p-6">
            {/* Calendar Header */}
            <div className="flex items-center justify-center mb-6 gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={handlePrevMonth}
              >
                <ChevronLeft className="size-5" />
              </Button>
              <h3 className="text-2xl font-bold text-orange-600">
                {year}.{String(month + 1).padStart(2, "0")}
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleNextMonth}
              >
                <ChevronRight className="size-5" />
              </Button>
            </div>

            {/* Days of week */}
            <div className="grid grid-cols-7 gap-1 mb-1">
              {[
                "SUN",
                "MON",
                "TUE",
                "WED",
                "THU",
                "FRI",
                "SAT",
              ].map((day, index) => (
                <div
                  key={day}
                  className={`text-center text-xs font-semibold py-3 border-b border-gray-200 ${
                    index === 0
                      ? "text-red-500"
                      : index === 6
                        ? "text-blue-500"
                        : "text-gray-500"
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar days */}
            <div className="grid grid-cols-7 gap-1">
              {days.map((day, index) => {
                const events = getEventsForDate(day);
                const isCurrentMonth = day.getMonth() === month;
                const isToday =
                  day.getDate() === new Date().getDate() &&
                  day.getMonth() === new Date().getMonth() &&
                  day.getFullYear() ===
                    new Date().getFullYear();

                return (
                  <div
                    key={index}
                    className={`
                      min-h-32 p-2 border border-gray-200 bg-white
                      ${!isCurrentMonth ? "bg-gray-50" : ""}
                      ${isToday ? "bg-orange-50" : ""}
                    `}
                  >
                    <div
                      className={`text-sm font-medium mb-2 ${
                        !isCurrentMonth
                          ? "text-gray-400"
                          : index % 7 === 0
                            ? "text-red-500"
                            : index % 7 === 6
                              ? "text-blue-500"
                              : "text-gray-700"
                      }`}
                    >
                      {day.getDate()}
                    </div>
                    <div className="space-y-1">
                      {events.map((event) => (
                        <div
                          key={`${event.id}-${event.type}`}
                          className="group flex items-center gap-1 text-xs hover:bg-gray-50 rounded px-1 py-0.5 cursor-pointer"
                          onClick={() => setSelectedDate(day)}
                        >
                          <span
                            className={`text-[10px] font-bold flex-shrink-0 px-1 rounded ${
                              event.type === "start"
                                ? "text-orange-600 bg-orange-100"
                                : "text-gray-500 bg-gray-100"
                            }`}
                          >
                            {event.type === "start"
                              ? "시"
                              : "끝"}
                          </span>
                          <span className="truncate text-gray-700 flex-1">
                            {event.company}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}