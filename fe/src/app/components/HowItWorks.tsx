import { Card } from "@/app/components/ui/card";
import { Users, Video, BarChart3, Award } from "lucide-react";

export function HowItWorks() {
  const steps = [
    {
      icon: Users,
      title: "1. 그룹 생성 및 매칭",
      description: "희망 직무(NCS 기반)를 선택하고 스터디 그룹을 생성하거나 참여하세요. 최대 4인까지 함께할 수 있습니다.",
      color: "bg-blue-100 text-blue-600"
    },
    {
      icon: Video,
      title: "2. 실시간 화상 면접",
      description: "WebRTC 기반 화상 환경에서 AI 코치가 제공하는 맞춤형 질문으로 실전 면접을 연습하세요.",
      color: "bg-green-100 text-green-600"
    },
    {
      icon: BarChart3,
      title: "3. AI 분석 리포트",
      description: "스터디 종료 후 음성 분석, 발표 데이터 등 객관적인 사실 기반 리포트를 제공받습니다.",
      color: "bg-purple-100 text-purple-600"
    },
    {
      icon: Award,
      title: "4. 자기주도 피드백",
      description: "녹화 영상과 데이터를 바탕으로 스스로 개선점을 찾고 성장하세요.",
      color: "bg-orange-100 text-orange-600"
    }
  ];

  return (
    <section id="how-it-works" className="py-20 bg-white">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">이용 방법</h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            간단한 4단계로 즉시 면접 스터디를 시작할 수 있습니다.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <Card key={index} className="p-6 hover:shadow-lg transition-shadow">
                <div className={`size-12 ${step.color} rounded-full flex items-center justify-center mb-4`}>
                  <Icon className="size-6" />
                </div>
                <h3 className="font-bold text-lg mb-2">{step.title}</h3>
                <p className="text-gray-600 text-sm">{step.description}</p>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
