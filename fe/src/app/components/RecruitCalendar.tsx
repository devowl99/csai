import { useState } from "react";
import { Card } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Building2,
  Users,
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
  { id: "1", company: "네이버", position: "백엔드 개발자", startDate: new Date(2026, 0, 28), deadline: "2026-02-15", deadlineDate: new Date(2026, 1, 15), category: "Backend", color: "bg-green-500" },
  { id: "2", company: "카카오", position: "프론트엔드 개발자", startDate: new Date(2026, 0, 25), deadline: "2026-02-10", deadlineDate: new Date(2026, 1, 10), category: "Frontend", color: "bg-yellow-500" },
  { id: "3", company: "삼성전자", position: "AI 엔지니어", startDate: new Date(2026, 0, 30), deadline: "2026-02-20", deadlineDate: new Date(2026, 1, 20), category: "AI/ML", color: "bg-blue-500" },
  { id: "4", company: "라인", position: "풀스택 개발자", startDate: new Date(2026, 0, 27), deadline: "2026-02-05", deadlineDate: new Date(2026, 1, 5), category: "Fullstack", color: "bg-purple-500" },
  { id: "5", company: "쿠팡", position: "데이터 엔지니어", startDate: new Date(2026, 0, 29), deadline: "2026-02-12", deadlineDate: new Date(2026, 1, 12), category: "Data", color: "bg-red-500" },
  { id: "6", company: "토스", position: "프론트엔드 개발자", startDate: new Date(2026, 0, 25), deadline: "2026-02-08", deadlineDate: new Date(2026, 1, 8), category: "Frontend", color: "bg-blue-600" },
  { id: "7", company: "우아한형제들", position: "백엔드 개발자", startDate: new Date(2026, 0, 28), deadline: "2026-02-18", deadlineDate: new Date(2026, 1, 18), category: "Backend", color: "bg-teal-500" },
  { id: "8", company: "당근마켓", position: "모바일 개발자", startDate: new Date(2026, 0, 27), deadline: "2026-02-14", deadlineDate: new Date(2026, 1, 14), category: "Mobile", color: "bg-orange-500" },
  { id: "9", company: "야놀자", position: "DevOps 엔지니어", startDate: new Date(2026, 0, 29), deadline: "2026-02-11", deadlineDate: new Date(2026, 1, 11), category: "DevOps", color: "bg-pink-500" },
  { id: "10", company: "NC소프트", position: "게임 서버 개발자", startDate: new Date(2026, 0, 30), deadline: "2026-02-16", deadlineDate: new Date(2026, 1, 16), category: "Backend", color: "bg-indigo-500" },
];

export function RecruitCalendar() {
  const { navigateTo } = useNavigation();
  const [currentDate, setCurrentDate] = useState(new Date(2026, 0, 1));
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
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
      .filter((event) => event.startDate.toDateString() === date.toDateString())
      .map((event) => ({ ...event, type: "start" as const }));
    const endEvents = mockRecruitEvents
      .filter((event) => event.deadlineDate.toDateString() === date.toDateString())
      .map((event) => ({ ...event, type: "end" as const }));
    return [...startEvents, ...endEvents];
  };

  const handlePrevMonth = () => { setCurrentDate(new Date(year, month - 1, 1)); };
  const handleNextMonth = () => { setCurrentDate(new Date(year, month + 1, 1)); };

  const selectedEvents = selectedDate ? getEventsForDate(selectedDate) : mockRecruitEvents;
  const displayedEvents = !selectedDate && !showAllNews ? selectedEvents.slice(0, 6) : selectedEvents;
  const hasMoreEvents = !selectedDate && selectedEvents.length > 6;

  return (
    <section id="calendar" className="py-16 md:py-20 bg-gray-50">
      {/* [수정 포인트] max-w-6xl 적용 및 mx-auto 중앙 정렬 */}
      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 mb-4 bg-blue-50 px-4 py-1.5 rounded-full border border-blue-100">
            <CalendarIcon className="size-5 text-blue-600" />
            <span className="text-sm font-bold text-blue-600 uppercase tracking-widest">Recruit Calendar</span>
          </div>
          <h2 className="text-3xl md:text-4xl font-black text-gray-900 mb-5 tracking-tight">
            IT 채용 일정 한눈에 보기
          </h2>
          <p className="text-gray-500 font-medium max-w-2xl mx-auto leading-relaxed">
            주요 IT 기업의 채용 공고를 실시간으로 확인하고,<br className="hidden sm:block" />
            최적의 타이밍에 면접 스터디 팀원을 모집하세요.
          </p>
        </div>

        {/* Event List Section */}
        <div className="mb-12">
          <Card className="p-8 border-none shadow-sm ring-1 ring-gray-100 bg-white rounded-[32px]">
            <h3 className="font-bold text-xl mb-8 flex items-center gap-2.5 tracking-tight text-gray-900">
              <Building2 className="size-6 text-blue-600" />
              {selectedDate
                ? `${selectedDate.getMonth() + 1}월 ${selectedDate.getDate()}일 채용 소식`
                : "실시간 채용 속보"}
            </h3>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedEvents.length === 0 ? (
                <div className="col-span-full text-center py-16 text-gray-400 font-bold border-2 border-dashed rounded-2xl">
                  해당 날짜에 예정된 채용 공고가 없습니다.
                </div>
              ) : (
                displayedEvents.map((event) => (
                  <div key={event.id} className="p-5 border border-gray-100 rounded-2xl hover:shadow-xl hover:-translate-y-1 transition-all bg-gray-50/30 group">
                    <div className="flex items-center gap-4 mb-4">
                      <div className={`w-11 h-11 rounded-xl ${event.color} flex items-center justify-center text-white font-black text-lg shadow-sm`}>
                        {event.company.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 group-hover:text-blue-600 transition-colors">{event.company}</h4>
                        <p className="text-xs text-gray-500 font-bold">{event.position}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mb-5">
                      <Badge variant="secondary" className="text-[10px] font-bold border-none px-2.5 bg-white shadow-sm">{event.category}</Badge>
                      <span className="text-[11px] text-gray-400 font-medium italic">마감: {event.deadline}</span>
                    </div>
                    <Button size="sm" variant="outline" className="w-full font-bold h-9 rounded-xl border-gray-200 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-all" onClick={() => navigateTo("lobby")}>
                      <Users className="size-3.5 mr-2" />
                      스터디 모집하기
                    </Button>
                  </div>
                ))
              )}
            </div>

            {hasMoreEvents && (
              <div className="text-center mt-10">
                <Button
                  variant="ghost"
                  className="font-bold text-gray-400 hover:text-blue-600 transition-colors"
                  onClick={() => setShowAllNews(!showAllNews)}
                >
                  {showAllNews ? "접기" : "공고 전체 보기"}
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* Main Calendar Card */}
        <Card className="p-8 border-none shadow-2xl ring-1 ring-gray-100 bg-white rounded-[32px] overflow-hidden">
          <div className="flex items-center justify-between mb-10 px-4">
            <Button variant="outline" size="sm" onClick={handlePrevMonth} className="rounded-xl border-gray-100 hover:bg-gray-50 transition-colors shadow-sm"><ChevronLeft className="size-5" /></Button>
            <h3 className="text-3xl font-black text-gray-900 tracking-tighter">
              {year}.<span className="text-blue-600">{String(month + 1).padStart(2, "0")}</span>
            </h3>
            <Button variant="outline" size="sm" onClick={handleNextMonth} className="rounded-xl border-gray-100 hover:bg-gray-50 transition-colors shadow-sm"><ChevronRight className="size-5" /></Button>
          </div>

          <div className="grid grid-cols-7 gap-px bg-gray-100 border border-gray-100 rounded-3xl overflow-hidden shadow-inner">
            {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((day, index) => (
              <div key={day} className={`bg-gray-50/80 py-4 text-center text-[11px] font-black tracking-widest ${index === 0 ? "text-red-500" : index === 6 ? "text-blue-500" : "text-gray-400"}`}>{day}</div>
            ))}
            {days.map((day, index) => {
              const events = getEventsForDate(day);
              const isCurrentMonth = day.getMonth() === month;
              const isToday = day.toDateString() === new Date().toDateString();

              return (
                <div key={index} className={`min-h-[140px] p-3 bg-white transition-colors cursor-pointer hover:bg-blue-50/30 ${!isCurrentMonth ? "opacity-30 pointer-events-none" : ""} ${isToday ? "bg-blue-50/50" : ""}`} onClick={() => setSelectedDate(day)}>
                  <div className={`text-sm font-black mb-3 ${index % 7 === 0 ? "text-red-500" : index % 7 === 6 ? "text-blue-500" : "text-gray-900"}`}>{day.getDate()}</div>
                  <div className="space-y-1.5">
                    {events.map((event, i) => (
                      <div key={i} className="flex items-center gap-1.5 p-1 rounded hover:bg-white/80 transition-colors">
                        <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${event.type === "start" ? "bg-orange-500" : "bg-gray-400"}`} />
                        <span className="text-[10px] font-bold truncate text-gray-600 tracking-tighter">{event.company}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </section>
  );
}