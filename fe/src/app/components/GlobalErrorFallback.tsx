import { FallbackProps } from "react-error-boundary";
import { AlertCircle, RefreshCw, Home } from "lucide-react";
import { Button } from "@/app/components/ui/button";

export function GlobalErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
            <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8 text-center border border-red-100">
                <div className="inline-flex items-center justify-center size-16 bg-red-100 rounded-full mb-6">
                    <AlertCircle className="size-8 text-red-600" />
                </div>

                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                    문제가 발생했습니다
                </h2>

                <p className="text-gray-600 mb-6 break-words">
                    {error instanceof Error ? error.message : "알 수 없는 오류가 발생했습니다."}
                </p>

                <div className="space-y-3">
                    <Button
                        onClick={resetErrorBoundary}
                        className="w-full gap-2"
                        size="lg"
                    >
                        <RefreshCw className="size-4" />
                        다시 시도하기
                    </Button>

                    <Button
                        variant="outline"
                        onClick={() => window.location.href = "/"}
                        className="w-full gap-2"
                    >
                        <Home className="size-4" />
                        홈으로 이동
                    </Button>
                </div>

                <div className="mt-8 pt-6 border-t border-gray-100">
                    <p className="text-xs text-gray-400">
                        문제가 지속되면 관리자에게 문의해주세요.
                    </p>
                </div>
            </div>
        </div>
    );
}
