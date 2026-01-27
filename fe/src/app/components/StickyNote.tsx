import { Card } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import { Trash2, Edit } from "lucide-react";

export interface Question {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
  createdBy: string;
  createdAt: string;
  color: string;
}

interface StickyNoteProps {
  question: Question;
  onDelete?: (id: string) => void;
  onEdit?: (id: string) => void;
}

const DIFFICULTY_CONFIG = {
  easy: { label: "쉬움", color: "bg-green-100 text-green-700" },
  medium: { label: "보통", color: "bg-yellow-100 text-yellow-700" },
  hard: { label: "어려움", color: "bg-red-100 text-red-700" },
};

export function StickyNote({ question, onDelete, onEdit }: StickyNoteProps) {
  const difficultyConfig = DIFFICULTY_CONFIG[question.difficulty];

  return (
    <Card
      className="p-4 hover:shadow-lg transition-all cursor-pointer relative group"
      style={{
        backgroundColor: question.color,
        minHeight: "180px",
      }}
    >
      {/* Delete and Edit buttons */}
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
        {onEdit && (
          <Button
            size="sm"
            variant="ghost"
            className="size-8 p-0 hover:bg-white/50"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(question.id);
            }}
          >
            <Edit className="size-4" />
          </Button>
        )}
        {onDelete && (
          <Button
            size="sm"
            variant="ghost"
            className="size-8 p-0 hover:bg-red-100"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(question.id);
            }}
          >
            <Trash2 className="size-4 text-red-600" />
          </Button>
        )}
      </div>

      {/* Content */}
      <div className="space-y-3">
        <div>
          <Badge variant="secondary" className="mb-2 text-xs">
            {question.category}
          </Badge>
          <h3 className="font-bold text-gray-900 mb-2 pr-16">{question.title}</h3>
          {question.description && (
            <p className="text-sm text-gray-700 line-clamp-2">{question.description}</p>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-gray-300">
          <span className="text-xs text-gray-600">{question.createdBy}</span>
          <Badge className={`text-xs ${difficultyConfig.color}`}>
            {difficultyConfig.label}
          </Badge>
        </div>
      </div>
    </Card>
  );
}
