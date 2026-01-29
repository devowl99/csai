import { useState } from "react";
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
import { LogIn, Mail, Lock } from "lucide-react";
import { Logo } from "@/app/components/Logo";

interface LoginDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignupClick: () => void;
}

export function LoginDialog({ open, onOpenChange, onSignupClick }: LoginDialogProps) {
  const { login } = useAuth();
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      await login({ email: loginEmail, password: loginPassword });
      toast.success("로그인되었습니다.");
      onOpenChange(false);
      // 폼 초기화
      setLoginEmail("");
      setLoginPassword("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "로그인에 실패했습니다.";
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialLogin = (provider: string) => {
    // TODO: 소셜 로그인 API 호출 (백엔드 미구현)
    toast.info(`${provider} 로그인은 준비 중입니다.`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex justify-center mb-2">
            <Logo className="h-16 w-auto" />
          </div>
          <DialogTitle className="sr-only">로그인</DialogTitle>
          <DialogDescription className="text-center">
            면접 스터디를 시작하려면 로그인하세요
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-md text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="login-email">이메일</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 size-4 text-gray-400" />
              <Input
                id="login-email"
                type="email"
                placeholder="이메일을 입력하세요"
                className="pl-10"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="login-password">비밀번호</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 size-4 text-gray-400" />
              <Input
                id="login-password"
                type="password"
                placeholder="비밀번호를 입력하세요"
                className="pl-10"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>
          </div>

          <Button type="submit" className="w-full gap-2" disabled={isLoading}>
            <LogIn className="size-4" />
            {isLoading ? "로그인 중..." : "로그인"}
          </Button>

          <div className="text-center">
            <button
              type="button"
              className="text-sm text-blue-600 hover:underline"
              onClick={() => {
                onOpenChange(false);
                onSignupClick();
              }}
            >
              회원가입
            </button>
          </div>
        </form>

        <div className="relative my-6">
          <Separator />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-2 text-xs text-gray-500">
            또는
          </span>
        </div>

        {/* 소셜 로그인 버튼들 */}
        <div className="space-y-3">
          <Button
            type="button"
            variant="outline"
            className="w-full gap-2 bg-[#FEE500] hover:bg-[#FEE500]/90 text-gray-900 border-0"
            onClick={() => handleSocialLogin("kakao")}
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
            onClick={() => handleSocialLogin("ssafy")}
            disabled={isLoading}
          >
            <span className="font-bold">SSAFY</span>
            SSAFY 계정으로 시작하기
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}