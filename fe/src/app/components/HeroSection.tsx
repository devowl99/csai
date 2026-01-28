import { Button } from "@/app/components/ui/button";
import { ArrowRight, Zap, Target, Brain } from "lucide-react";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { Logo } from "@/app/components/Logo";

export function HeroSection() {
  const { navigateTo } = useNavigation();

  return (
    <section className="bg-gradient-to-b from-blue-50 to-white py-20">
      <div className="container mx-auto px-4">
        <div className="max-w-4xl mx-auto text-center">
          {/* Logo */}
          <div className="flex justify-center mb-6">
            <Logo className="h-24 w-auto" />
          </div>

          <div className="inline-block mb-4 px-4 py-2 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
            NCS 기반 즉석 IT 기술 면접 스터디
          </div>
          
          <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
            스터디 모집부터 결과 보고서까지 한 번에<br />
            <span className="text-blue-600">맞춤형 AI 화상 면접 스터디</span>
          </h1>
          
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            스터디원 모집, 일정 조율의 번거로움은 이제 그만.
            AI 코치와 함께 실시간으로 면접 연습을 시작하세요.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
            <Button size="lg" className="gap-2 text-lg px-8 py-6" onClick={() => navigateTo("lobby")}>
              지금 시작하기
              <ArrowRight className="size-5" />
            </Button>
            <Button size="lg" variant="outline" className="text-lg px-8 py-6">
              데모 보기
            </Button>
          </div>

          {/* Core Values */}
          <div className="grid md:grid-cols-3 gap-8 mt-16">
            <div className="bg-white p-6 rounded-lg shadow-sm border">
              <div className="size-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Zap className="size-6 text-blue-600" />
              </div>
              <h3 className="font-bold text-lg mb-2">즉시성 (Instant)</h3>
              <p className="text-gray-600 text-sm">
                스터디원 모집, 일정 조율 등 불필요한 절차 제거
              </p>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-sm border">
              <div className="size-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Target className="size-6 text-green-600" />
              </div>
              <h3 className="font-bold text-lg mb-2">객관성 (Objective)</h3>
              <p className="text-gray-600 text-sm">
                AI의 주관적 평가를 배제하고 '사실(Fact)' 기반의 데이터 제공
              </p>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-sm border">
              <div className="size-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Brain className="size-6 text-purple-600" />
              </div>
              <h3 className="font-bold text-lg mb-2">메타인지 (Self-Reflection)</h3>
              <p className="text-gray-600 text-sm">
                녹화 영상 및 데이터 분석 리포트를 통한 자기 주도적 피드백
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}