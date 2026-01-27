import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/app/components/ui/dialog";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Textarea } from "@/app/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { Plus } from "lucide-react";

interface AddQuestionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddQuestion: (question: {
    title: string;
    description: string;
    category: string;
    difficulty: string;
  }) => void;
}

const NCS_QUESTION_CATEGORIES = [
  "자료구조",
  "알고리즘",
  "운영체제",
  "네트워크",
  "데이터베이스",
  "소프트웨어 공학",
  "프로그래밍 언어",
  "웹 개발",
  "시스템 설계",
  "보안",
  "클라우드/DevOps",
  "프로젝트 경험"
];

export function AddQuestionDialog({ open, onOpenChange, onAddQuestion }: AddQuestionDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [difficulty, setDifficulty] = useState("medium");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!category) {
      alert("카테고리를 선택해주세요.");
      return;
    }

    onAddQuestion({
      title,
      description,
      category,
      difficulty,
    });

    // Reset form
    setTitle("");
    setDescription("");
    setCategory("");
    setDifficulty("medium");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>면접 질문 추가</DialogTitle>
          <DialogDescription>
            면접 연습을 위한 질문을 추가하세요. NCS 기반 카테고리로 분류됩니다.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 질문 제목 */}
          <div className="space-y-2">
            <Label htmlFor="question-title">
              질문 제목 <span className="text-red-500">*</span>
            </Label>
            <Input
              id="question-title"
              placeholder="예) HTTP와 HTTPS의 차이점을 설명하세요"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          {/* 질문 설명 */}
          <div className="space-y-2">
            <Label htmlFor="question-description">
              질문 설명 (선택)
            </Label>
            <Textarea
              id="question-description"
              placeholder="질문에 대한 추가 설명이나 참고 사항을 작성하세요."
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* 카테고리 */}
          <div className="space-y-2">
            <Label htmlFor="category">
              카테고리 (NCS 기반) <span className="text-red-500">*</span>
            </Label>
            <Select value={category} onValueChange={setCategory} required>
              <SelectTrigger>
                <SelectValue placeholder="카테고리를 선택하세요" />
              </SelectTrigger>
              <SelectContent>
                {NCS_QUESTION_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 난이도 */}
          <div className="space-y-2">
            <Label htmlFor="difficulty">
              난이도 <span className="text-red-500">*</span>
            </Label>
            <Select value={difficulty} onValueChange={setDifficulty}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="easy">쉬움</SelectItem>
                <SelectItem value="medium">보통</SelectItem>
                <SelectItem value="hard">어려움</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              취소
            </Button>
            <Button type="submit" className="gap-2">
              <Plus className="size-4" />
              추가
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
