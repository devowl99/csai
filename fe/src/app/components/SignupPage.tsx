import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/app/contexts/AuthContext";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Separator } from "@/app/components/ui/separator";
import { User, Mail, Lock, ArrowLeft } from "lucide-react";
import { Logo } from "@/app/components/Logo";
import { useNavigation } from "@/app/contexts/NavigationContext";

export function SignupPage() {
  const { signup } = useAuth();
  const { navigateTo } = useNavigation();
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupPasswordConfirm, setSignupPasswordConfirm] = useState("");
  const [signupName, setSignupName] = useState("");
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Email validation regex (simple standard)
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  useEffect(() => {
    if (signupEmail && !EMAIL_REGEX.test(signupEmail)) {
      setEmailError("올바른 이메일 형식이 아닙니다.");
    } else {
      setEmailError("");
    }
  }, [signupEmail]);

  useEffect(() => {
    if (signupPassword) {
      if (signupPassword.length < 6) {
        setPasswordError("비밀번호는 6자 이상이어야 합니다.");
      } else if (signupPasswordConfirm && signupPassword !== signupPasswordConfirm) {
        setPasswordError("비밀번호가 일치하지 않습니다.");
      } else {
        setPasswordError("");
      }
    } else {
      setPasswordError("");
    }
  }, [signupPassword, signupPasswordConfirm]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // 이메일 검증
    if (!EMAIL_REGEX.test(signupEmail)) {
      setError("올바른 이메일 형식을 입력해주세요.");
      return;
    }

    // 비밀번호 확인 검증
    if (signupPassword !== signupPasswordConfirm) {
      setError("비밀번호가 일치하지 않습니다.");
      return;
    }

    // 비밀번호 길이 검증
    if (signupPassword.length < 6) {
      setError("비밀번호는 최소 6자 이상이어야 합니다.");
      return;
    }

    setIsLoading(true);

    try {
      await signup({
        email: signupEmail,
        password: signupPassword,
        nickname: signupName,
      });

      toast.success("회원가입이 완료되었습니다!");
      navigateTo("home");
    } catch (err) {
      const message = err instanceof Error ? err.message : "회원가입에 실패했습니다.";
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialSignup = (provider: string) => {
    // TODO: 소셜 회원가입 API 호출 (백엔드 미구현)
    toast.info(`${provider} 회원가입은 준비 중입니다.`);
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

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-md text-sm mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSignup} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="signup-name">닉네임</Label>
            <div className="relative">
              <User className="absolute left-3 top-3 size-4 text-gray-400" />
              <Input
                id="signup-name"
                type="text"
                placeholder="닉네임을 입력하세요"
                className="pl-10"
                value={signupName}
                onChange={(e) => setSignupName(e.target.value)}
                disabled={isLoading}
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
                disabled={isLoading}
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
                placeholder="비밀번호를 입력하세요 (6자 이상)"
                className="pl-10"
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                minLength={6}
                disabled={isLoading}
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
                minLength={6}
                disabled={isLoading}
                required
              />
            </div>
            {passwordError && <p className="text-xs text-red-500 mt-1 ml-1">{passwordError}</p>}
          </div>

          <Button type="submit" className="w-full gap-2" disabled={isLoading}>
            <User className="size-4" />
            {isLoading ? "회원가입 중..." : "회원가입"}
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
            disabled={isLoading}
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
            disabled={isLoading}
          >
            <span className="font-bold">SSAFY</span>
            SSAFY 계정으로 시작하기
          </Button>
        </div>
      </div>
    </div>
  );
}