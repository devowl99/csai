import { Logo } from "@/app/components/Logo";

export function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-300 py-8">
      {/* [변경 포인트] 바로가기 섹션 제거 후 간결한 정보만 유지 */}
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col items-center text-center gap-4 mb-6">
          <Logo className="h-9 w-auto" variant="white" />
          {/* <p className="text-[15px] text-gray-400 leading-relaxed max-w-lg">
            당신의 성장을 데이터로 증명하는 IT 면접 파트너 CS-AI
          </p>
          <p className="text-xs text-gray-500 font-medium">
            © 2026 CS-AI. All rights reserved.
          </p> */}
        </div>

        <div className="border-t border-gray-800 pt-6 text-center text-sm text-gray-500 font-medium">
          {/* <p>IT 직무 면접 대비 AI 화상 스터디 플랫폼 | CS-AI</p> */}
          <p>당신의 성장을 데이터로 증명하는 IT 면접 파트너 CS-AI</p>
          <p className="text-xs text-gray-500 font-medium">
            © 2026 CS-AI. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
