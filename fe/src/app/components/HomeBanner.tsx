import { useState } from "react";
import { ChevronLeft, ChevronRight, Megaphone } from "lucide-react";
import { useNavigation } from "@/app/contexts/NavigationContext";

export function HomeBanner() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const { navigateTo } = useNavigation();
  const totalSlides = 2;

  const nextSlide = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentSlide((prev) => (prev + 1) % totalSlides);
  };

  const prevSlide = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const handleBannerClick = () => {
    if (currentSlide === 0) {
      navigateTo("lobby");
    } else if (currentSlide === 1) {
      navigateTo("recruit-calendar");
    }
  };

  return (
    <section className="py-6 md:py-8 bg-white">
      <div className="max-w-6xl mx-auto px-6">
        <div
          onClick={handleBannerClick}
          className={`relative rounded-[32px] overflow-hidden transition-shadow min-h-[340px] md:min-h-[400px] flex items-center cursor-pointer hover:shadow-lg ${currentSlide === 0
            ? "bg-gradient-to-r from-purple-400 via-pink-300 to-rose-200"
            : "bg-gradient-to-r from-blue-400 via-blue-300 to-cyan-200"
            }`}
        >
          {/* Subtle logo background */}
          <div className="absolute inset-0 pointer-events-none select-none">
            <img
              src="/logo.png.png"
              alt=""
              aria-hidden="true"
              className="absolute left-[58%] top-1/2 w-40 -translate-x-1/2 -translate-y-1/2 opacity-25 mix-blend-soft-light md:w-56 md:opacity-70 lg:w-64 filter grayscale"
            />
          </div>

          {/* Content Wrapper */}
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-4 md:gap-5 w-full p-8 md:p-12">

            {/* Slide 1: 이용 방법 */}
            {currentSlide === 0 && (
              <>
                <div className="flex-1 z-10 text-center md:text-left">
                  <div className="inline-block mb-3">
                    <span className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-4 py-1.5 rounded-full text-xs md:text-sm font-bold">
                      HOW TO USE
                    </span>
                  </div>
                  <h2 className="text-2xl md:text-4xl font-bold text-gray-900 mb-3 leading-snug">
                    CS-AI와 함께하는<br className="hidden md:block" /> 면접 스터디 🚀
                  </h2>
                  <p className="text-gray-800 text-sm md:text-lg max-w-md mx-auto md:mx-0 leading-relaxed">
                    빠른 매칭으로 기다림 없이! <br/> AI의 객관적인 피드백과 함께 실전 면접을 준비하세요!
                  </p>
                </div>

                <div className="relative flex-shrink-0 w-full md:w-auto mt-4 md:mt-0">
                  <div className="relative h-32 md:h-48 flex items-center justify-center md:justify-end">
                    <div className="space-y-2 md:space-y-3 scale-90 md:scale-100">
                      <div className="bg-white/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-md ml-auto max-w-[200px] md:max-w-[250px]">
                        <p className="text-gray-800 text-xs md:text-sm font-medium">① 스터디 그룹 찾기</p>
                      </div>
                      <div className="bg-white/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-md ml-auto max-w-[220px] md:max-w-[280px]">
                        <p className="text-gray-800 text-xs md:text-sm">② WebRTC 실시간 모의 면접</p>
                      </div>
                      <div className="bg-purple-500 rounded-lg px-4 py-2 shadow-md mr-auto max-w-[240px] md:max-w-[300px]">
                        <p className="text-white text-xs md:text-sm font-medium">③ AI 상세 리포트로 분석! 📈</p>
                      </div>
                    </div>
                    {/* Decorative Megaphone - 가려짐 방지를 위해 위치 조정 */}
                    <div className="absolute -top-6 -right-2 md:-right-4 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full p-3 md:p-4 shadow-lg hidden sm:block">
                      <Megaphone className="size-6 md:size-8 text-white" />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Slide 2: 채용 달력 */}
            {currentSlide === 1 && (
              <>
                <div className="flex-1 z-10 text-center md:text-left">
                  <div className="inline-block mb-3">
                    <span className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-4 py-1.5 rounded-full text-xs md:text-sm font-bold">
                      NOTICE
                    </span>
                  </div>
                  <h2 className="text-2xl md:text-4xl font-bold text-gray-900 mb-3 leading-snug">
                    2026 상반기<br className="hidden md:block" /> 채용 일정 공개! 🎯
                  </h2>
                  <p className="text-gray-800 text-sm md:text-lg max-w-md mx-auto md:mx-0 leading-relaxed">
                    주요 IT 기업들의 채용 일정을 한눈에 확인하고, <br/> 지금 바로 면접 준비를 시작하세요!
                  </p>
                </div>

                <div className="relative flex-shrink-0 w-full md:w-auto mt-4 md:mt-0">
                  <div className="relative h-32 md:h-48 flex items-center justify-center md:justify-end">
                    <div className="space-y-2 md:space-y-3 scale-90 md:scale-100">
                      <div className="bg-white/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-md ml-auto">
                        <p className="text-gray-800 text-xs md:text-sm font-medium">네이버, 카카오 채용 시작!</p>
                      </div>
                      <div className="bg-white/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-md ml-auto text-right">
                        <p className="text-gray-800 text-xs md:text-sm leading-tight">채용 일정이 업데이트 되었어요! 📅</p>
                      </div>
                      <div className="bg-blue-500 rounded-lg px-4 py-2 shadow-md mr-auto">
                        <p className="text-white text-xs md:text-sm font-medium">실전 연습하고 합격 가자! 💪</p>
                      </div>
                    </div>
                    <div className="absolute -top-6 -right-2 md:-right-4 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-full p-3 md:p-4 shadow-lg transform rotate-12 hidden sm:block">
                      <Megaphone className="size-6 md:size-8 text-white" />
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Pagination Controls - 버튼 가림 방지를 위해 z-20 설정 */}
          <div className="absolute bottom-6 right-6 flex items-center gap-2 bg-white/80 backdrop-blur-sm rounded-full px-3 py-2 shadow-md z-20">
            <button
              onClick={prevSlide}
              className="hover:bg-gray-100 rounded-full p-1 transition-colors"
              aria-label="Previous slide"
            >
              <ChevronLeft className="size-4 md:size-5 text-gray-600" />
            </button>

            <div className="flex items-center gap-1.5 px-1">
              {Array.from({ length: totalSlides }).map((_, index) => (
                <button
                  key={index}
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentSlide(index);
                  }}
                  className={`text-xs md:text-sm transition-colors ${index === currentSlide ? "text-gray-900 font-bold" : "text-gray-400"
                    }`}
                >
                  {index + 1}
                </button>
              ))}
            </div>

            <button
              onClick={nextSlide}
              className="hover:bg-gray-100 rounded-full p-1 transition-colors"
              aria-label="Next slide"
            >
              <ChevronRight className="size-4 md:size-5 text-gray-600" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
