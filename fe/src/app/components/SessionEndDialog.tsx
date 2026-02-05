import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/app/components/ui/alert-dialog";
import { Clock, Users, MessageSquare, Sparkles } from "lucide-react";

interface SessionEndDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  sessionDuration: string;
  participantCount: number;
  questionCount: number;
}

export function SessionEndDialog({
  open,
  onOpenChange,
  onConfirm,
  sessionDuration,
  participantCount,
  questionCount,
}: SessionEndDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl">
            화상 스터디를 종료하시겠습니까?
          </AlertDialogTitle>
          <AlertDialogDescription>
            세션을 종료하면 AI가 자동으로 화상 스터디 분석 보고서를 생성합니다.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {/* Session Stats */}
        <div className="space-y-4">
          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <h4 className="font-medium text-sm text-gray-900 mb-3">
              세션 요약
            </h4>
            <div className="flex items-center gap-3 text-sm">
              <Clock className="size-4 text-gray-600" />
              <span className="text-gray-600">진행 시간:</span>
              <span className="font-medium text-gray-900">{sessionDuration}</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Users className="size-4 text-gray-600" />
              <span className="text-gray-600">참여자:</span>
              <span className="font-medium text-gray-900">{participantCount}명</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <MessageSquare className="size-4 text-gray-600" />
              <span className="text-gray-600">진행된 질문:</span>
              <span className="font-medium text-gray-900">{questionCount}개</span>
            </div>
          </div>

          {/* AI Report Info */}
          <div className="bg-gradient-to-br from-purple-50 to-blue-50 rounded-lg p-4 border border-purple-200">
            <div className="flex gap-3">
              <Sparkles className="size-5 text-purple-600 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="font-medium text-sm text-gray-900">
                  AI 분석 보고서에 포함되는 내용
                </h4>
                <ul className="text-xs text-gray-600 space-y-1">
                  <li>• 개인별 면접 점수 및 세부 평가</li>
                  <li>• 질문별 답변 분석 및 피드백</li>
                  <li>• 발표 스타일 및 언어 습관 분석</li>
                  <li>• 개선점 및 향후 학습 방향 제안</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel>계속 진행</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>
            종료 및 보고서 생성
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}