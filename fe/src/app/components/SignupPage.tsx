import { useState } from "react";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Separator } from "@/app/components/ui/separator";
import { User, Mail, Lock, ArrowLeft } from "lucide-react";
import { Logo } from "@/app/components/Logo";
import { useNavigation } from "@/app/contexts/NavigationContext";

export function SignupPage() {
  const { navigateTo } = useNavigation();
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupPasswordConfirm, setSignupPasswordConfirm] = useState("");
  const [signupName, setSignupName] = useState("");

  const handleSignup = (e: React.FormEvent) => {
    e.preventDefault();
    // TODO: 실제 회원가입 API 호출
    if (signupPassword !== signupPasswordConfirm) {
      alert("비밀번호가 일치하지 않습니다.");
      return;
    }
    console.log("Signup:", { email: signupEmail, password: signupPassword, name: signupName });
    alert("회원가입이 완료되었습니다! 로그인 페이지로 이동합니다.");
    navigateTo("home");
  };

  const handleSocialSignup = (provider: string) => {
    // TODO: 실제 소셜 회원가입 API 호출
    console.log(`Social signup with ${provider}`);
    alert("회원가입이 완료되었습니다!");
    navigateTo("home");
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-lg shadow-lg p-8">
        <button
          onClick={() => navigateTo("home")}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
        >
          <ArrowLeft className="size-4" />
          뒤로 가기
        </button>

        <div className="flex justify-center mb-6">
          <Logo className="h-16 w-auto" />
        </div>

        <h1 className="text-2xl font-bold text-center mb-2">회원가입</h1>
        <p className="text-gray-600 text-center mb-8">
          CS-AI와 함께 면접 스터디를 시작하세요
        </p>

        <form onSubmit={handleSignup} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="signup-name">이름</Label>
            <div className="relative">
              <User className="absolute left-3 top-3 size-4 text-gray-400" />
              <Input
                id="signup-name"
                type="text"
                placeholder="이름을 입력하세요"
                className="pl-10"
                value={signupName}
                onChange={(e) => setSignupName(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-email">이메일</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 size-4 text-gray-400" />
              <Input
                id="signup-email"
                type="email"
                placeholder="이메일을 입력하세요"
                className="pl-10"
                value={signupEmail}
                onChange={(e) => setSignupEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-password">비밀번호</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 size-4 text-gray-400" />
              <Input
                id="signup-password"
                type="password"
                placeholder="비밀번호를 입력하세요 (8자 이상)"
                className="pl-10"
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-password-confirm">비밀번호 확인</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 size-4 text-gray-400" />
              <Input
                id="signup-password-confirm"
                type="password"
                placeholder="비밀번호를 다시 입력하세요"
                className="pl-10"
                value={signupPasswordConfirm}
                onChange={(e) => setSignupPasswordConfirm(e.target.value)}
                minLength={8}
                required
              />
            </div>
          </div>

          <Button type="submit" className="w-full gap-2">
            <User className="size-4" />
            회원가입
          </Button>

          <p className="text-xs text-gray-500 text-center">
            회원가입 시{" "}
            <button type="button" className="text-blue-600 hover:underline">
              이용약관
            </button>
            과{" "}
            <button type="button" className="text-blue-600 hover:underline">
              개인정보처리방침
            </button>
            에 동의하게 됩니다.
          </p>
        </form>

        <div className="relative my-6">
          <Separator />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-2 text-xs text-gray-500">
            또는
          </span>
        </div>

        {/* 소셜 회원가입 버튼들 */}
        <div className="space-y-3">
          <Button
            type="button"
            variant="outline"
            className="w-full gap-2 bg-[#FEE500] hover:bg-[#FEE500]/90 text-gray-900 border-0"
            onClick={() => handleSocialSignup("kakao")}
          >
            <svg className="size-5" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 3C6.477 3 2 6.477 2 10.8c0 2.828 1.875 5.308 4.688 6.72-.188.656-.375 1.406-.469 1.781-.094.375-.047.656.282.844.328.188.656.094.938-.094.281-.188 1.875-1.219 2.719-1.781C10.688 18.46 11.344 18.6 12 18.6c5.523 0 10-3.477 10-7.8S17.523 3 12 3z"
                fill="#381E1F"
              />
            </svg>
            카카오로 시작하기
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full gap-2 bg-blue-600 hover:bg-blue-700 text-white border-0"
            onClick={() => handleSocialSignup("ssafy")}
          >
            <span className="font-bold">SSAFY</span>
            SSAFY 계정으로 시작하기
          </Button>
        </div>
      </div>
    </div>
  );
}