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
    if (currentSlide === 1) {
      navigateTo("recruit-calendar");
    }
    // 첫 번째 슬라이드는 클릭해도 이동하지 않음 (이용 방법 설명)
  };

  return (
    <section className="py-8 bg-gray-50">
      <div className="container mx-auto px-4">
        <div
          onClick={handleBannerClick}
          className={`relative rounded-3xl p-8 md:p-12 overflow-hidden transition-shadow ${
            currentSlide === 1 ? "cursor-pointer hover:shadow-lg" : ""
          } ${
            currentSlide === 0
              ? "bg-gradient-to-r from-purple-400 via-pink-300 to-rose-200"
              : "bg-gradient-to-r from-blue-400 via-blue-300 to-cyan-200"
          }`}
        >
          {/* Content */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-8">
            {/* Slide 1: 이용 방법 */}
            {currentSlide === 0 && (
              <>
                {/* Left Content */}
                <div className="flex-1 z-10">
                  <div className="inline-block mb-4">
                    <span className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-4 py-1.5 rounded-full text-sm font-bold">
                      HOW TO USE
                    </span>
                  </div>
                  
                  <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">
                    CS-AI와 함께하는 면접 스터디 🚀
                  </h2>
                  
                  <p className="text-gray-800 text-lg">
                    즉석 매칭으로 기다림 없이, AI 분석으로 객관적인 피드백을 받으며 실전 면접을 준비하세요!
                  </p>
                </div>

                {/* Right Content - Steps */}
                <div className="relative flex-shrink-0 w-full md:w-auto">
                  <div className="relative h-48 flex items-center justify-end">
                    <div className="space-y-3 max-w-sm">
                      <div className="bg-white/90 backdrop-blur-sm rounded-2xl rounded-tr-sm px-5 py-3 shadow-md ml-auto max-w-[250px]">
                        <p className="text-gray-800 font-medium">① 스터디 그룹 찾기</p>
                      </div>
                      
                      <div className="bg-white/90 backdrop-blur-sm rounded-2xl rounded-tr-sm px-5 py-3 shadow-md ml-auto max-w-[280px]">
                        <p className="text-gray-800">
                          ② WebRTC 화상으로<br />
                          실시간 모의 면접 진행
                        </p>
                      </div>
                      
                      <div className="bg-purple-500 rounded-2xl rounded-bl-sm px-5 py-3 shadow-md mr-auto max-w-[300px]">
                        <p className="text-white font-medium">
                          ③ AI가 분석한 상세 리포트로<br />
                          면접 스킬 향상! 📈
                        </p>
                      </div>
                    </div>

                    {/* Sparkle Icon */}
                    <div className="absolute -top-4 right-0 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full p-4 shadow-lg">
                      <Megaphone className="size-8 text-white" />
                    </div>
                    
                    {/* Decorative lines */}
                    <div className="absolute -top-8 right-2 space-y-1">
                      <div className="w-8 h-1 bg-purple-500 rounded-full transform rotate-45"></div>
                      <div className="w-6 h-1 bg-purple-500 rounded-full transform rotate-45 ml-2"></div>
                      <div className="w-4 h-1 bg-purple-500 rounded-full transform rotate-45 ml-4"></div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Slide 2: 채용 달력 */}
            {currentSlide === 1 && (
              <>
                {/* Left Content */}
                <div className="flex-1 z-10">
                  <div className="inline-block mb-4">
                    <span className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-4 py-1.5 rounded-full text-sm font-bold">
                      NOTICE
                    </span>
                  </div>
                  
                  <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">
                    2026 상반기 채용 일정 공개! 🎯
                  </h2>
                  
                  <p className="text-gray-800 text-lg">
                    주요 IT 기업들의 채용 일정을 한눈에 확인하고, 지금 바로 면접 준비를 시작하세요!
                  </p>
                </div>

                {/* Right Content - Chat Bubbles */}
                <div className="relative flex-shrink-0 w-full md:w-auto">
                  <div className="relative h-48 flex items-center justify-end">
                    {/* Chat bubbles */}
                    <div className="space-y-3 max-w-sm">
                      <div className="bg-white/90 backdrop-blur-sm rounded-2xl rounded-tr-sm px-5 py-3 shadow-md ml-auto max-w-[250px]">
                        <p className="text-gray-800 font-medium">네이버, 카카오 채용 시작!</p>
                      </div>
                      
                      <div className="bg-white/90 backdrop-blur-sm rounded-2xl rounded-tr-sm px-5 py-3 shadow-md ml-auto max-w-[280px]">
                        <p className="text-gray-800">
                          삼성, LG 등 주요 기업<br />
                          채용 일정이 업데이트 되었어요! 📅
                        </p>
                      </div>
                      
                      <div className="bg-blue-500 rounded-2xl rounded-bl-sm px-5 py-3 shadow-md mr-auto max-w-[300px]">
                        <p className="text-white font-medium">
                          CS-AI와 함께 실전 면접 연습하고<br />
                          합격의 기회를 잡으세요! 💪
                        </p>
                      </div>
                    </div>

                    {/* Megaphone Icon */}
                    <div className="absolute -top-4 right-0 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-full p-4 shadow-lg transform rotate-12">
                      <Megaphone className="size-8 text-white" />
                    </div>
                    
                    {/* Decorative lines */}
                    <div className="absolute -top-8 right-2 space-y-1">
                      <div className="w-8 h-1 bg-indigo-500 rounded-full transform rotate-45"></div>
                      <div className="w-6 h-1 bg-indigo-500 rounded-full transform rotate-45 ml-2"></div>
                      <div className="w-4 h-1 bg-indigo-500 rounded-full transform rotate-45 ml-4"></div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Pagination Controls */}
          <div className="absolute bottom-6 right-6 flex items-center gap-2 bg-white/80 backdrop-blur-sm rounded-full px-3 py-2 shadow-md">
            <button
              onClick={prevSlide}
              className="hover:bg-gray-100 rounded-full p-1 transition-colors"
              aria-label="Previous slide"
            >
              <ChevronLeft className="size-4 text-gray-600" />
            </button>
            
            <div className="flex items-center gap-1.5">
              {Array.from({ length: totalSlides }).map((_, index) => (
                <button
                  key={index}
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentSlide(index);
                  }}
                  className={`text-sm transition-colors ${
                    index === currentSlide
                      ? "text-gray-900 font-bold"
                      : "text-gray-400"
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
              <ChevronRight className="size-4 text-gray-600" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}