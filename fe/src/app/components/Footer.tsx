import { Calendar } from "lucide-react";
import { Logo } from "@/app/components/Logo";

export function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-300 py-8">
      {/* [변경 포인트] py-16 -> py-8로 상하 여백 축소 */}
      <div className="max-w-6xl mx-auto px-6">
        <div className="grid md:grid-cols-4 gap-12 mb-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <Logo className="h-9 w-auto" variant="white" />
            </div>
            <p className="text-[15px] text-gray-400 mb-4 leading-relaxed max-w-md">
              기다림 없는 즉석 매칭, AI와 함께하는 직무별 실전 면접 스터디.<br />
              당신의 성장을 데이터로 증명하는 IT 면접 파트너입니다.
            </p>
            <p className="text-xs text-gray-500 font-medium">
              © 2026 CS-AI. All rights reserved.
            </p>
          </div>

          <div>
            <h4 className="font-bold text-white mb-4 text-lg">서비스</h4>
            <ul className="space-y-3 text-sm font-medium">
              <li><a href="#" className="hover:text-white transition-colors">스터디 찾기</a></li>
              <li><a href="#" className="hover:text-white transition-colors">그룹 만들기</a></li>
              <li><a href="#calendar" className="hover:text-white transition-colors">채용 달력</a></li>
              <li><a href="#" className="hover:text-white transition-colors">마이페이지</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-white mb-4 text-lg">지원</h4>
            <ul className="space-y-3 text-sm font-medium">
              <li><a href="#" className="hover:text-white transition-colors">사용 가이드</a></li>
              <li><a href="#" className="hover:text-white transition-colors">FAQ</a></li>
              <li><a href="#" className="hover:text-white transition-colors">문의하기</a></li>
              <li><a href="#" className="hover:text-white transition-colors">이용약관</a></li>
            </ul>
          </div>
        </div>

        {/* [변경 포인트] pt-10 -> pt-6으로 여백 축소 */}
        <div className="border-t border-gray-800 pt-6 text-center text-sm text-gray-500 font-medium">
          <p>NCS 기반 IT 기술 면접 스터디 플랫폼 | CS-AI</p>
        </div>
      </div>
    </footer>
  );
}