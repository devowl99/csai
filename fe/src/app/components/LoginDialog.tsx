import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/app/contexts/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Separator } from "@/app/components/ui/separator";
import { LogIn, Mail, Lock, User, UserPlus } from "lucide-react";
import { Logo } from "@/app/components/Logo";

interface LoginDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignupClick?: () => void; // 이 줄을 추가하세요! (선택적 속성)
}

export function LoginDialog({ open, onOpenChange , onSignupClick }: LoginDialogProps) {
  const { login, signup } = useAuth();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [nickname, setNickname] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");

  useEffect(() => {
    if (!open) {
      setTimeout(() => {
        setMode("login");
        setError("");
        setEmail("");
        setPassword("");
        setNickname("");
        setPasswordConfirm("");
      }, 300);
    }
  }, [open]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (mode === "signup") {
      if (password !== passwordConfirm) {
        setError("비밀번호가 일치하지 않습니다.");
        return;
      }
      if (password.length < 6) {
        setError("비밀번호는 최소 6자 이상이어야 합니다.");
        return;
      }
    }

    setIsLoading(true);
    try {
      if (mode === "login") {
        await login({ email, password });
        // [수정 포인트] 유지 시간을 2초(2000ms)로 단축
        toast.success("로그인되었습니다.", { duration: 1000 });
      } else {
        await signup({ email, password, nickname });
        // [수정 포인트] 유지 시간을 2초(2000ms)로 단축
        toast.success("회원가입이 완료되었습니다!", { duration: 2000 });
      }
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "인증에 실패했습니다.";
      setError(message);
      // 에러 알림도 가독성을 위해 시간을 3초로 적절히 설정
      toast.error(message, { duration: 3000 });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialLogin = (provider: string) => {
    toast.info(`${provider} 로그인은 현재 준비 중입니다. 일반 회원가입을 이용해주세요.`, { duration: 3000 });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md flex flex-col max-h-[90vh]">
        <DialogHeader className="shrink-0">
          <div className="flex justify-center mb-2">
            <Logo className="h-12 w-auto" />
          </div>
          <DialogTitle className="text-center text-xl font-bold">
            {mode === "login" ? "로그인" : "회원가입"}
          </DialogTitle>
          <DialogDescription className="text-center">
            {mode === "login"
              ? "면접 스터디를 시작하려면 로그인하세요"
              : "CS-AI와 함께 면접 스터디를 시작하세요"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pr-2 py-4 custom-scrollbar">
          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-md text-sm mb-4">
              {error}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {mode === "signup" && (
              <div className="space-y-2">
                <Label htmlFor="auth-nickname">닉네임</Label>
                <div className="relative">
                  <User className="absolute left-3 top-3 size-4 text-gray-400" />
                  <Input
                    id="auth-nickname"
                    placeholder="닉네임을 입력하세요"
                    className="pl-10"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    disabled={isLoading}
                    required
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="auth-email">이메일</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 size-4 text-gray-400" />
                <Input
                  id="auth-email"
                  type="email"
                  placeholder="이메일을 입력하세요"
                  className="pl-10"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="auth-password">비밀번호</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 size-4 text-gray-400" />
                <Input
                  id="auth-password"
                  type="password"
                  placeholder={mode === "login" ? "비밀번호를 입력하세요" : "비밀번호 (6자 이상)"}
                  className="pl-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  required
                />
              </div>
            </div>

            {mode === "signup" && (
              <div className="space-y-2">
                <Label htmlFor="auth-password-confirm">비밀번호 확인</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 size-4 text-gray-400" />
                  <Input
                    id="auth-password-confirm"
                    type="password"
                    placeholder="비밀번호를 다시 입력하세요"
                    className="pl-10"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    disabled={isLoading}
                    required
                  />
                </div>
              </div>
            )}

            <Button type="submit" className="w-full gap-2 mt-2" disabled={isLoading}>
              {mode === "login" ? <LogIn className="size-4" /> : <UserPlus className="size-4" />}
              {isLoading
                ? (mode === "login" ? "로그인 중..." : "가입 중...")
                : (mode === "login" ? "로그인" : "회원가입")}
            </Button>
          </form>

          <div className="relative my-6">
            <Separator />
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-2 text-xs text-gray-500">
              또는
            </span>
          </div>

          <div className="space-y-3">
            <Button
              type="button"
              variant="outline"
              className="w-full gap-2 bg-[#FEE500] hover:bg-[#FEE500]/90 text-gray-900 border-0"
              onClick={() => handleSocialLogin("kakao")}
              disabled={isLoading}
            >
              <svg className="size-5" viewBox="0 0 24 24" fill="none">
                <path d="M12 3C6.477 3 2 6.477 2 10.8c0 2.828 1.875 5.308 4.688 6.72-.188.656-.375 1.406-.469 1.781-.094.375-.047.656.282.844.328.188.656.094.938-.094.281-.188 1.875-1.219 2.719-1.781C10.688 18.46 11.344 18.6 12 18.6c5.523 0 10-3.477 10-7.8S17.523 3 12 3z" fill="#381E1F" />
              </svg>
              카카오로 시작하기
            </Button>
          </div>
        </div>

        <div className="shrink-0 pt-4 border-t text-center text-sm">
          {mode === "login" ? (
            <p className="text-gray-600">
              계정이 없으신가요?{" "}
              <button
                type="button"
                className="text-blue-600 font-semibold hover:underline"
                onClick={() => setMode("signup")}
              >
                회원가입
              </button>
            </p>
          ) : (
            <p className="text-gray-600">
              이미 계정이 있으신가요?{" "}
              <button
                type="button"
                className="text-blue-600 font-semibold hover:underline"
                onClick={() => setMode("login")}
              >
                로그인
              </button>
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}