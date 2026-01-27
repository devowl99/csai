import { Calendar } from "lucide-react";
import { Logo } from "@/app/components/Logo";

export function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-300 py-12">
      <div className="container mx-auto px-4">
        <div className="grid md:grid-cols-4 gap-8 mb-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <Logo className="h-8 w-auto" variant="white" />
            </div>
            <p className="text-sm text-gray-400 mb-4">
              기다림 없는 즉석 매칭, AI와 함께하는 직무별 실전 면접 스터디
            </p>
            <p className="text-xs text-gray-500">
              © 2026 CS-AI. All rights reserved.
            </p>
          </div>

          <div>
            <h4 className="font-bold text-white mb-4">서비스</h4>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="hover:text-white transition-colors">스터디 찾기</a></li>
              <li><a href="#" className="hover:text-white transition-colors">그룹 만들기</a></li>
              <li><a href="#calendar" className="hover:text-white transition-colors">채용 달력</a></li>
              <li><a href="#" className="hover:text-white transition-colors">마이페이지</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-white mb-4">지원</h4>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="hover:text-white transition-colors">사용 가이드</a></li>
              <li><a href="#" className="hover:text-white transition-colors">FAQ</a></li>
              <li><a href="#" className="hover:text-white transition-colors">문의하기</a></li>
              <li><a href="#" className="hover:text-white transition-colors">이용약관</a></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-800 pt-8 text-center text-sm text-gray-500">
          <p>NCS 기반 IT 기술 면접 스터디 플랫폼</p>
        </div>
      </div>
    </footer>
  );
}