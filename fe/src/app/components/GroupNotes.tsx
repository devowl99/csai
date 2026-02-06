import { useState, useEffect } from "react";
import { Card } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Textarea } from "@/app/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar";
import { StickyNote, Plus, Trash2, Edit2, Check, X } from "lucide-react";
import { useAuth } from "@/app/contexts/AuthContext";
import { memoService } from "@/services/memoService";
import type { Memo } from "@/types/api";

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

export function GroupNotes({ groupId }: GroupNotesProps) {
  const { user } = useAuth();
  const [notes, setNotes] = useState<GroupNote[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [newNoteContent, setNewNoteContent] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  // 메모 목록 불러오기
  useEffect(() => {
    loadNotes();
  }, [groupId]);

  const loadNotes = async () => {
    setIsLoading(true);
    try {
      const response = await memoService.getMemos(groupId, 0, 50);

      // Backend Memo를 Frontend GroupNote로 변환
      const mappedNotes: GroupNote[] = response.memos.map((memo: Memo) => {
        const dateStr = memo.createdAt;
        // 백엔드 날짜가 UTC일 경우 한국 시간(+9) 보정을 위해 'Z'를 추가합니다.
        const normalizedDate = (dateStr && !dateStr.endsWith('Z')) ? `${dateStr}Z` : dateStr;

        return {
          id: String(memo.memoId),
          content: memo.content,
          authorId: String(memo.authorId),
          authorName: memo.authorNickname,
          createdAt: new Date(normalizedDate).toLocaleString("ko-KR", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
      });

      setNotes(mappedNotes);
    } catch (error) {
      console.error("Failed to load memos:", error);
      alert("메모를 불러오는데 실패했습니다.");
      setNotes([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddNote = async () => {
    if (!newNoteContent.trim()) return;

    try {
      await memoService.createMemo(groupId, { content: newNoteContent });
      await loadNotes(); // 새로고침
      setNewNoteContent("");
      setIsAdding(false);
    } catch (error) {
      console.error("Failed to create memo:", error);
      alert("메모 작성에 실패했습니다.");
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!confirm("이 메모를 삭제하시겠습니까?")) return;

    try {
      await memoService.deleteMemo(groupId, noteId);
      await loadNotes(); // 새로고침
    } catch (error) {
      console.error("Failed to delete memo:", error);
      alert("메모 삭제에 실패했습니다.");
    }
  };

  const handleStartEdit = (note: GroupNote) => {
    setEditingNoteId(note.id);
    setEditContent(note.content);
  };

  const handleSaveEdit = async (noteId: string) => {
    if (!editContent.trim()) return;

    try {
      await memoService.updateMemo(groupId, noteId, { content: editContent });
      await loadNotes(); // 새로고침
      setEditingNoteId(null);
      setEditContent("");
    } catch (error) {
      console.error("Failed to update memo:", error);
      alert("메모 수정에 실패했습니다.");
    }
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
        {isLoading ? (
          <div className="text-center py-8 text-gray-500">로딩 중...</div>
        ) : notes.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <StickyNote className="size-12 mx-auto mb-3 text-gray-300" />
            <p className="text-sm">아직 작성된 메모가 없습니다</p>
            <p className="text-xs">공유할 내용을 메모로 남겨보세요</p>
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
                    {user && String(user.id) === note.authorId && editingNoteId !== note.id && (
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
