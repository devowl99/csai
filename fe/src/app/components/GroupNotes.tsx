import { useState } from "react";
import { Card } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Textarea } from "@/app/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { StickyNote, Plus, Trash2, Edit2, Check, X } from "lucide-react";
import { CURRENT_USER_ID } from "@/app/contexts/GroupContext";

export interface GroupNote {
  id: string;
  content: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt?: string;
}

interface GroupNotesProps {
  groupId: string;
}

// Mock data - 실제로는 백엔드에서 가져올 데이터
const MOCK_NOTES: Record<string, GroupNote[]> = {
  "1": [
    {
      id: "n1",
      content: "면접 질문 리스트:\n1. JVM의 메모리 구조 설명\n2. GC 동작 원리\n3. Spring Boot의 장점",
      authorId: "user-1",
      authorName: "김철수",
      createdAt: "2026-01-20 14:30",
    },
    {
      id: "n2",
      content: "다음 세션 준비사항:\n- REST API 설계 원칙 복습\n- DB 인덱싱 전략 정리",
      authorId: "user-2",
      authorName: "이영희",
      createdAt: "2026-01-21 10:15",
    },
  ],
  "2": [],
  "3": [],
};

export function GroupNotes({ groupId }: GroupNotesProps) {
  const [notes, setNotes] = useState<GroupNote[]>(MOCK_NOTES[groupId] || []);
  const [isAdding, setIsAdding] = useState(false);
  const [newNoteContent, setNewNoteContent] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  const handleAddNote = () => {
    if (!newNoteContent.trim()) return;

    const newNote: GroupNote = {
      id: `n${Date.now()}`,
      content: newNoteContent,
      authorId: CURRENT_USER_ID,
      authorName: "김철수", // TODO: 실제 사용자 이름으로 대체
      createdAt: new Date().toLocaleString("ko-KR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setNotes([newNote, ...notes]);
    setNewNoteContent("");
    setIsAdding(false);
  };

  const handleDeleteNote = (noteId: string) => {
    if (confirm("이 메모를 삭제하시겠습니까?")) {
      setNotes(notes.filter((note) => note.id !== noteId));
    }
  };

  const handleStartEdit = (note: GroupNote) => {
    setEditingNoteId(note.id);
    setEditContent(note.content);
  };

  const handleSaveEdit = (noteId: string) => {
    if (!editContent.trim()) return;

    setNotes(
      notes.map((note) =>
        note.id === noteId
          ? {
              ...note,
              content: editContent,
              updatedAt: new Date().toLocaleString("ko-KR", {
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              }),
            }
          : note
      )
    );
    setEditingNoteId(null);
    setEditContent("");
  };

  const handleCancelEdit = () => {
    setEditingNoteId(null);
    setEditContent("");
  };

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <StickyNote className="size-5 text-blue-600" />
          <h3 className="font-bold text-lg">그룹 메모</h3>
          <span className="text-sm text-gray-500">({notes.length})</span>
        </div>
        {!isAdding && (
          <Button size="sm" onClick={() => setIsAdding(true)} className="gap-2">
            <Plus className="size-4" />
            메모 추가
          </Button>
        )}
      </div>

      {/* Add New Note */}
      {isAdding && (
        <div className="mb-4 p-4 border rounded-lg bg-gray-50">
          <Textarea
            placeholder="면접 준비 메모를 작성하세요..."
            value={newNoteContent}
            onChange={(e) => setNewNoteContent(e.target.value)}
            className="mb-3 min-h-[100px] bg-white"
          />
          <div className="flex gap-2 justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setIsAdding(false);
                setNewNoteContent("");
              }}
              className="gap-1"
            >
              <X className="size-4" />
              취소
            </Button>
            <Button size="sm" onClick={handleAddNote} className="gap-1">
              <Check className="size-4" />
              저장
            </Button>
          </div>
        </div>
      )}

      {/* Notes List */}
      <div className="space-y-3">
        {notes.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <StickyNote className="size-12 mx-auto mb-3 text-gray-300" />
            <p className="text-sm">아직 작성된 메모가 없습니다</p>
            <p className="text-xs">면접 준비 내용을 메모로 남겨보세요</p>
          </div>
        ) : (
          notes.map((note) => (
            <div
              key={note.id}
              className="p-4 border rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-start gap-3">
                <Avatar className="size-8">
                  <AvatarFallback className="bg-blue-100 text-blue-600 text-xs">
                    {note.authorName.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <span className="font-medium text-sm">{note.authorName}</span>
                      <span className="text-xs text-gray-500 ml-2">
                        {note.updatedAt ? `${note.updatedAt} (수정됨)` : note.createdAt}
                      </span>
                    </div>
                    {note.authorId === CURRENT_USER_ID && editingNoteId !== note.id && (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleStartEdit(note)}
                          className="h-7 w-7 p-0"
                        >
                          <Edit2 className="size-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteNote(note.id)}
                          className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="size-3" />
                        </Button>
                      </div>
                    )}
                  </div>

                  {editingNoteId === note.id ? (
                    <div>
                      <Textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="mb-2 min-h-[80px]"
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleCancelEdit}
                          className="gap-1"
                        >
                          <X className="size-4" />
                          취소
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleSaveEdit(note.id)}
                          className="gap-1"
                        >
                          <Check className="size-4" />
                          저장
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-700 whitespace-pre-wrap break-words">
                      {note.content}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
