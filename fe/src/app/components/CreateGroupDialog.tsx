import { useState, useEffect } from "react";
import { toast } from "sonner";
import { groupService } from "@/services/groupService";
import { jobService, Job } from "@/services/jobService";
import { useNavigation } from "@/app/contexts/NavigationContext";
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
import { Badge } from "@/app/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { Users, Plus, X, Filter } from "lucide-react";

interface CreateGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateGroupDialog({ open, onOpenChange }: CreateGroupDialogProps) {
  const { navigateTo } = useNavigation();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [maxMembers, setMaxMembers] = useState(4);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Job selection state
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);

  // 계층적 카테고리 선택 상태
  const [majorCategory, setMajorCategory] = useState<string>("");
  const [middleCategory, setMiddleCategory] = useState<string>("");
  const [minorCategory, setMinorCategory] = useState<string>("");
  const [detailCategory, setDetailCategory] = useState<string>("");

  // Jobs 데이터를 기반으로 계층 구조 동적 생성
  const getMajorCategories = () => {
    if (!jobs || !Array.isArray(jobs)) return [];
    return Array.from(new Set(jobs.map((j) => j.highLevel)));
  };

  const getMiddleCategories = () => {
    if (!jobs || !Array.isArray(jobs)) return [];
    return Array.from(new Set(jobs.filter(j => j.highLevel === majorCategory).map(j => j.midLevel)));
  };

  const getMinorCategories = () => {
    if (!jobs || !Array.isArray(jobs)) return [];
    return Array.from(new Set(jobs.filter(j => j.highLevel === majorCategory && j.midLevel === middleCategory).map(j => j.lowLevel)));
  };

  const getDetailCategories = () => {
    if (!jobs || !Array.isArray(jobs)) return [];
    return Array.from(new Set(jobs.filter(j => j.highLevel === majorCategory && j.midLevel === middleCategory && j.lowLevel === minorCategory).map(j => j.name)));
  };

  // 카테고리 추가 핸들러
  const handleAddCategory = () => {
    if (!majorCategory || !middleCategory || !minorCategory || !detailCategory) {
      toast.error("모든 분류를 선택해주세요.");
      return;
    }

    const categoryPath = `${majorCategory}/${middleCategory}/${minorCategory}/${detailCategory}`;

    if (selectedCategories.includes(categoryPath)) {
      toast.error("이미 추가된 카테고리입니다.");
      return;
    }

    setSelectedCategories((prev) => [...prev, categoryPath]);

    // 선택 초기화 (소분류, 세분류만 리셋하여 연속 입력 편의성 제공)
    setDetailCategory("");
  };

  // Load jobs when dialog opens
  useEffect(() => {
    const loadJobs = async () => {
      if (!open) return;

      setJobsLoading(true);
      try {
        const data = await jobService.getJobs();
        setJobs(data);
      } catch (error) {
        const msg = error instanceof Error ? error.message : "알 수 없는 오류";
        console.error("Failed to load jobs:", error);
        setError(`직무 목록을 불러오는데 실패했습니다: ${msg}`);
      } finally {
        setJobsLoading(false);
      }
    };

    loadJobs();
  }, [open]);

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setTitle("");
      setDescription("");
      setSelectedCategories([]);
      setMaxMembers(4);
      setJobs([]);
      setError("");

      setMajorCategory("");
      setMiddleCategory("");
      setMinorCategory("");
      setDetailCategory("");
    }
  }, [open]);

  // 카테고리 제거 핸들러
  const handleRemoveCategory = (category: string) => {
    setSelectedCategories((prev) => prev.filter((c) => c !== category));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (selectedCategories.length === 0) {
      setError("최소 1개 이상의 직무 카테고리를 선택해주세요.");
      return;
    }

    // NCS 카테고리를 Job ID로 매핑
    const derivedJobIds: number[] = [];

    // 모든 카테고리 순회하며 해당하는 Job ID 찾기
    selectedCategories.forEach(catPath => {
      const [high, mid, low, name] = catPath.split('/');

      // 정확히 일치하는 Job 찾기
      const matchedJob = jobs.find(j =>
        j.highLevel === high &&
        j.midLevel === mid &&
        j.lowLevel === low &&
        j.name === name
      );

      if (matchedJob) {
        if (!derivedJobIds.includes(matchedJob.id)) {
          derivedJobIds.push(matchedJob.id);
        }
      }
    });

    if (derivedJobIds.length === 0) {
      setError("선택한 직무 정보를 시스템에서 찾을 수 없습니다.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await groupService.createGroup({
        title,
        description,
        maxMembers,
        jobIds: derivedJobIds, // 매핑된 ID 전송
      });

      toast.success("그룹이 생성되었습니다!");

      // Reset form
      setTitle("");
      setDescription("");
      setSelectedCategories([]);
      setMaxMembers(4);
      onOpenChange(false);

      // 생성된 그룹 상세 페이지로 리다이렉트
      if (response.groupId) {
        window.location.href = `/groups/${response.groupId}`;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "그룹 생성에 실패했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">스터디 그룹 생성</DialogTitle>
          <DialogDescription>
            새로운 면접 스터디 그룹을 만들어보세요. 같은 직무를 준비하는 동료들과 함께 성장할 수 있습니다.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-md text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 그룹 제목 */}
          <div className="space-y-2">
            <Label htmlFor="title">
              그룹 제목 <span className="text-red-500">*</span>
            </Label>
            <Input
              id="title"
              placeholder="예) 네이버 백엔드 면접 스터디"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>

          {/* 그룹 설명 */}
          <div className="space-y-2">
            <Label htmlFor="description">
              그룹 설명 <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="description"
              placeholder="스터디 그룹에 대한 간단한 설명을 작성해주세요."
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>

          {/* NCS 직무 카테고리 */}
          <div className="space-y-2">
            <Label>
              직무 카테고리 (NCS 기반) <span className="text-red-500">*</span>
            </Label>
            <p className="text-sm text-gray-500 mb-3">
              백엔드에 등록된 직무를 불러와 표시합니다. 선택한 카테고리: {selectedCategories.length}개
            </p>

            {jobsLoading ? (
              <div className="text-sm text-gray-400 py-2">직무 목록을 불러오는 중...</div>
            ) : (
              <div className="flex flex-wrap gap-2 mb-3">
                {/* 대분류 */}
                <Select value={majorCategory} onValueChange={(value) => {
                  setMajorCategory(value);
                  setMiddleCategory("");
                  setMinorCategory("");
                  setDetailCategory("");
                }}>
                  <SelectTrigger className="w-40">
                    <Filter className="size-4 mr-2" />
                    <SelectValue placeholder="대분류" />
                  </SelectTrigger>
                  <SelectContent>
                    {getMajorCategories().map((major) => (
                      <SelectItem key={major} value={major}>
                        {major}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* 중분류 */}
                <Select
                  value={middleCategory}
                  onValueChange={(value) => {
                    setMiddleCategory(value);
                    setMinorCategory("");
                    setDetailCategory("");
                  }}
                  disabled={!majorCategory}
                >
                  <SelectTrigger className="w-40">
                    <Filter className="size-4 mr-2" />
                    <SelectValue placeholder="중분류" />
                  </SelectTrigger>
                  <SelectContent>
                    {getMiddleCategories().map((middle) => (
                      <SelectItem key={middle} value={middle}>
                        {middle}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* 소분류 */}
                <Select
                  value={minorCategory}
                  onValueChange={(value) => {
                    setMinorCategory(value);
                    setDetailCategory("");
                  }}
                  disabled={!middleCategory}
                >
                  <SelectTrigger className="w-40">
                    <Filter className="size-4 mr-2" />
                    <SelectValue placeholder="소분류" />
                  </SelectTrigger>
                  <SelectContent>
                    {getMinorCategories().map((minor) => (
                      <SelectItem key={minor} value={minor}>
                        {minor}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* 세분류 */}
                <Select
                  value={detailCategory}
                  onValueChange={setDetailCategory}
                  disabled={!minorCategory}
                >
                  <SelectTrigger className="w-40">
                    <Filter className="size-4 mr-2" />
                    <SelectValue placeholder="세분류" />
                  </SelectTrigger>
                  <SelectContent>
                    {getDetailCategories().map((detail: string) => (
                      <SelectItem key={detail} value={detail}>
                        {detail}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* 추가 버튼 */}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddCategory}
                  disabled={!majorCategory || !middleCategory || !minorCategory || !detailCategory || isLoading}
                >
                  <Plus className="size-4 mr-1" />
                  추가
                </Button>
              </div>
            )}

            {/* 선택된 카테고리 목록 */}
            {selectedCategories.length > 0 && (
              <div className="flex flex-wrap gap-2 p-4 border rounded-lg bg-gray-50">
                {selectedCategories.map((category) => (
                  <Badge
                    key={category}
                    variant="default"
                    className="bg-blue-600 hover:bg-blue-700 px-3 py-2 text-sm gap-2"
                  >
                    {category.split("/").join(" > ")}
                    <X
                      className="size-3 cursor-pointer"
                      onClick={() => handleRemoveCategory(category)}
                    />
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* 최대 인원 */}
          <div className="space-y-2">
            <Label htmlFor="maxMembers">
              최대 인원 <span className="text-red-500">*</span>
            </Label>
            <div className="flex items-center gap-4">
              <Input
                id="maxMembers"
                type="number"
                min={1}
                max={4}
                value={maxMembers}
                onChange={(e) => setMaxMembers(Number(e.target.value))}
                className="w-24"
                disabled={isLoading}
                required
              />
              <span className="text-sm text-gray-500">
                <Users className="inline size-4 mr-1" />
                1~4명까지 설정 가능
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              취소
            </Button>
            <Button type="submit" className="gap-2" disabled={isLoading}>
              <Plus className="size-4" />
              {isLoading ? "그룹 생성 중..." : "그룹 생성"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}