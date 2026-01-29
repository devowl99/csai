import { useState, useEffect } from "react";
import { toast } from "sonner";
import { groupService } from "@/services/groupService";
import { jobService, Job } from "@/services/jobService";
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

// NCS 기반 IT 직무 분류 체계
const NCS_HIERARCHY = {
  "개발": {
    "백엔드 개발": {
      "Java/Kotlin": ["Spring Boot", "JPA/Hibernate", "MyBatis", "Kotlin"],
      "Python": ["Django", "FastAPI", "Flask"],
      "Node.js": ["Express", "NestJS", "Koa"],
      "C#/.NET": [".NET Core", "ASP.NET", "Entity Framework"],
      "Go": ["Gin", "Echo", "gRPC"],
      "PHP": ["Laravel", "Symfony", "CodeIgniter"]
    },
    "프론트엔드 개발": {
      "React": ["Next.js", "Redux", "Recoil", "React Query"],
      "Vue": ["Vue 3", "Nuxt.js", "Vuex", "Pinia"],
      "Angular": ["Angular 15+", "RxJS", "NgRx"],
      "기타": ["Svelte", "jQuery", "Vanilla JS"]
    },
    "모바일 개발": {
      "iOS": ["Swift", "SwiftUI", "UIKit", "Objective-C"],
      "Android": ["Kotlin", "Jetpack Compose", "Java"],
      "크로스 플랫폼": ["React Native", "Flutter", "Ionic"]
    },
    "게임 개발": {
      "Unity": ["Unity 2D", "Unity 3D", "Unity UI"],
      "Unreal Engine": ["UE5", "Blueprint", "C++"],
      "기타 엔진": ["Godot", "Cocos2d", "Web Game"]
    }
  },
  "인프라/DevOps": {
    "DevOps": {
      "CI/CD": ["Jenkins", "GitLab CI", "GitHub Actions", "CircleCI"],
      "컨테이너": ["Docker", "Kubernetes", "Docker Compose"],
      "IaC": ["Terraform", "Ansible", "CloudFormation"],
      "모니터링": ["Prometheus", "Grafana", "ELK Stack"]
    },
    "클라우드": {
      "AWS": ["EC2", "S3", "Lambda", "RDS"],
      "Azure": ["Azure VM", "Azure Functions", "Cosmos DB"],
      "GCP": ["Compute Engine", "Cloud Functions", "BigQuery"],
      "기타": ["네이버 클라우드", "Oracle Cloud"]
    },
    "보안": {
      "웹 보안": ["OWASP", "침투 테스트", "보안 취약점 분석"],
      "네트워크 보안": ["방화벽", "VPN", "IDS/IPS"],
      "애플리케이션 보안": ["인증/인가", "암호화", "보안 코딩"]
    }
  },
  "데이터": {
    "데이터 엔지니어링": {
      "데이터 파이프라인": ["Apache Airflow", "Apache Kafka", "Apache Spark"],
      "데이터베이스": ["MySQL", "PostgreSQL", "MongoDB", "Redis"],
      "ETL": ["Hadoop", "Hive", "Presto"]
    },
    "데이터 분석": {
      "분석 도구": ["Python", "R", "SQL"],
      "시각화": ["Tableau", "Power BI", "Matplotlib"],
      "통계": ["회귀 분석", "A/B 테스트", "시계열 분석"]
    },
    "AI/ML": {
      "머신러닝": ["scikit-learn", "XGBoost", "LightGBM"],
      "딥러닝": ["TensorFlow", "PyTorch", "Keras"],
      "NLP": ["BERT", "GPT", "LangChain"],
      "컴퓨터 비전": ["OpenCV", "YOLO", "CNN"]
    }
  },
  "기타": {
    "QA/테스트": {
      "자동화 테스트": ["Selenium", "Cypress", "Jest", "JUnit"],
      "성능 테스트": ["JMeter", "Gatling", "k6"],
      "모바일 테스트": ["Appium", "Espresso", "XCUITest"]
    },
    "임베디드": {
      "펌웨어": ["C", "C++", "Assembly"],
      "IoT": ["Arduino", "Raspberry Pi", "MQTT"],
      "RTOS": ["FreeRTOS", "Embedded Linux"]
    },
    "블록체인": {
      "스마트 컨트랙트": ["Solidity", "Web3.js"],
      "플랫폼": ["Ethereum", "Hyperledger", "Klaytn"]
    }
  }
};

// Type for NCS hierarchy access - use Record to allow string indexing
type NCSHierarchy = typeof NCS_HIERARCHY;
type MajorCategory = keyof NCSHierarchy;
type MiddleCategories = Record<string, Record<string, string[]>>;
type MinorCategories = Record<string, string[]>;

export function CreateGroupDialog({ open, onOpenChange }: CreateGroupDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [maxMembers, setMaxMembers] = useState(4);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Job selection state
  const [selectedJobIds, setSelectedJobIds] = useState<number[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);

  // 계층적 카테고리 선택 상태
  const [majorCategory, setMajorCategory] = useState<string>("");
  const [middleCategory, setMiddleCategory] = useState<string>("");
  const [minorCategory, setMinorCategory] = useState<string>("");
  const [detailCategory, setDetailCategory] = useState<string>("");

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

    // 선택 초기화
    setMajorCategory("");
    setMiddleCategory("");
    setMinorCategory("");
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
        console.error("Failed to load jobs:", error);
        setError("직무 목록을 불러오는데 실패했습니다.");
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
      setSelectedJobIds([]);
      setJobs([]);
      setError("");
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

    // Job selection validation
    if (selectedJobIds.length === 0) {
      setError("최소 1개 이상의 면접 직무를 선택해주세요.");
      return;
    }

    setIsLoading(true);

    try {
      await groupService.createGroup({
        title,
        description,
        maxMembers,
        jobIds: selectedJobIds,
      });

      toast.success("그룹이 생성되었습니다!");

      // Reset form
      setTitle("");
      setDescription("");
      setSelectedCategories([]);
      setSelectedJobIds([]);
      setMaxMembers(4);
      onOpenChange(false);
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
              계층적으로 직무를 선택하여 추가할 수 있습니다. 선택한 카테고리: {selectedCategories.length}개
            </p>

            {/* 계층적 선택 */}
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
                  {Object.keys(NCS_HIERARCHY).map((major) => (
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
                  {majorCategory &&
                    Object.keys(NCS_HIERARCHY[majorCategory as MajorCategory]).map((middle) => (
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
                  {majorCategory && middleCategory &&
                    Object.keys((NCS_HIERARCHY[majorCategory as MajorCategory] as MiddleCategories)[middleCategory]).map((minor) => (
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
                  {majorCategory && middleCategory && minorCategory &&
                    ((NCS_HIERARCHY[majorCategory as MajorCategory] as MiddleCategories)[middleCategory] as MinorCategories)[minorCategory].map((detail: string) => (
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

          {/* 면접 직무 선택 */}
          <div className="space-y-2">
            <Label htmlFor="jobs">
              면접 직무 선택 <span className="text-red-500">*</span>
            </Label>
            <p className="text-sm text-gray-500">
              면접을 준비할 직무를 선택하세요 (복수 선택 가능)
            </p>

            {jobsLoading ? (
              <div className="text-sm text-gray-500">직무 목록 로딩 중...</div>
            ) : (
              <div className="border rounded-lg p-4 max-h-60 overflow-y-auto">
                {/* 카테고리별로 그룹핑 */}
                {Object.entries(
                  jobs.reduce((acc, job) => {
                    if (!acc[job.category]) acc[job.category] = [];
                    acc[job.category].push(job);
                    return acc;
                  }, {} as Record<string, Job[]>)
                ).map(([category, categoryJobs]) => (
                  <div key={category} className="mb-4 last:mb-0">
                    <h4 className="font-semibold text-sm text-gray-700 mb-2">
                      {category}
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      {categoryJobs.map((job) => (
                        <label
                          key={job.id}
                          className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-2 rounded"
                        >
                          <input
                            type="checkbox"
                            checked={selectedJobIds.includes(job.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedJobIds([...selectedJobIds, job.id]);
                              } else {
                                setSelectedJobIds(
                                  selectedJobIds.filter((id) => id !== job.id)
                                );
                              }
                            }}
                            className="size-4"
                          />
                          <span className="text-sm">{job.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 선택된 직무 표시 */}
            {selectedJobIds.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {selectedJobIds.map((jobId) => {
                  const job = jobs.find((j) => j.id === jobId);
                  return job ? (
                    <Badge key={jobId} variant="secondary" className="gap-1">
                      {job.name}
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedJobIds(selectedJobIds.filter((id) => id !== jobId))
                        }
                        className="ml-1 hover:text-red-600"
                      >
                        ×
                      </button>
                    </Badge>
                  ) : null;
                })}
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