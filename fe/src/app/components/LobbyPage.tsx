import { useState, useMemo } from "react";
import { Plus, X, Filter } from "lucide-react";
import { Skeleton } from "@/app/components/ui/skeleton";
import { useAuth } from "@/app/contexts/AuthContext";
import { Header } from "@/app/components/Header";
import { CreateGroupDialog } from "@/app/components/CreateGroupDialog";
import { GroupCard, Group } from "@/app/components/GroupCard";
import { LoginDialog } from "@/app/components/LoginDialog";
import { useGroups } from "@/app/contexts/GroupContext";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";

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

// ... imports

export function LobbyPage() {
  const { isLoggedIn } = useAuth();
  const { groups, addGroup, isLoading } = useGroups();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);

  // 계층적 필터 상태
  const [majorCategory, setMajorCategory] = useState<string>("");
  const [middleCategory, setMiddleCategory] = useState<string>("");
  const [minorCategory, setMinorCategory] = useState<string>("");
  const [detailCategory, setDetailCategory] = useState<string>("");

  const { navigateTo } = useNavigation();

  const handleCreateGroup = (newGroup: {
    title: string;
    description: string;
    categories: string[];
    maxMembers: number;
  }) => {
    const group: Group = {
      id: Date.now().toString(),
      ...newGroup,
      currentMembers: 1,
      createdBy: "나",
      createdAt: "방금 전",
      status: "recruiting"
    };

    addGroup(group);
    alert("그룹이 생성되었습니다!");
  };

  const handleJoinRequest = (groupId: string) => {
    if (!isLoggedIn) {
      alert("로그인이 필요합니다.");
      setIsLoginDialogOpen(true);
      return;
    }
    // TODO: 실제 API 호출
    alert(`그룹 ${groupId}에 참여 신청했습니다. 그룹장의 승인을 기다려주세요.`);
  };

  const handleLogin = () => {
    setIsLoginDialogOpen(false);
  };

  const handleSignupClick = () => {
    setIsLoginDialogOpen(false);
    navigateTo("signup");
  };

  // 필터링 로직
  const filteredGroups = useMemo(() => groups.filter((group) => {
    // 모집 완료된 그룹은 제외
    if (group.status === "full") {
      return false;
    }

    // 내가 생성한 그룹은 제외 (createdBy가 "나"인 경우)
    if (group.createdBy === "나") {
      return false;
    }

    const matchesCategory =
      !majorCategory ||
      group.categories.some((category) => {
        const [major, middle, minor, detail] = category.split("/");
        return (
          major === majorCategory &&
          (!middleCategory || middle === middleCategory) &&
          (!minorCategory || minor === minorCategory) &&
          (!detailCategory || detail === detailCategory)
        );
      });

    return matchesCategory;
  }), [groups, majorCategory, middleCategory, minorCategory, detailCategory]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      {/* Header */}
      <div className="bg-white border-b">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">스터디 그룹 로비</h1>
              <p className="text-gray-600">
                원하는 직무의 스터디 그룹을 찾거나, 새로운 그룹을 만들어보세요.
              </p>
            </div>
            <Button
              size="lg"
              className="gap-2"
              onClick={() => {
                if (!isLoggedIn) {
                  alert("로그인이 필요합니다.");
                  setIsLoginDialogOpen(true);
                  return;
                }
                setIsCreateDialogOpen(true);
              }}
            >
              <Plus className="size-5" />
              그룹 생성
            </Button>
          </div>

          {/* Search and Filters */}
          <div className="flex flex-col md:flex-row gap-4">
            {/* Category Filter */}
            <Select value={majorCategory} onValueChange={setMajorCategory}>
              <SelectTrigger className="w-full md:w-48">
                <Filter className="size-4 mr-2" />
                <SelectValue placeholder="대분류" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">전체</SelectItem>
                {Object.keys(NCS_HIERARCHY).map((major) => (
                  <SelectItem key={major} value={major}>
                    {major}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Middle Category Filter */}
            <Select value={middleCategory} onValueChange={setMiddleCategory}>
              <SelectTrigger className="w-full md:w-48">
                <Filter className="size-4 mr-2" />
                <SelectValue placeholder="중분류" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">전체</SelectItem>
                {majorCategory && majorCategory !== "all" &&
                  Object.keys(NCS_HIERARCHY[majorCategory]).map((middle) => (
                    <SelectItem key={middle} value={middle}>
                      {middle}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>

            {/* Minor Category Filter */}
            <Select value={minorCategory} onValueChange={setMinorCategory}>
              <SelectTrigger className="w-full md:w-48">
                <Filter className="size-4 mr-2" />
                <SelectValue placeholder="소분류" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">전체</SelectItem>
                {majorCategory && middleCategory && middleCategory !== "all" &&
                  Object.keys(NCS_HIERARCHY[majorCategory][middleCategory]).map((minor) => (
                    <SelectItem key={minor} value={minor}>
                      {minor}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>

            {/* Detail Category Filter */}
            <Select value={detailCategory} onValueChange={setDetailCategory}>
              <SelectTrigger className="w-full md:w-48">
                <Filter className="size-4 mr-2" />
                <SelectValue placeholder="세분류" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">전체</SelectItem>
                {majorCategory && middleCategory && minorCategory && minorCategory !== "all" &&
                  NCS_HIERARCHY[majorCategory][middleCategory][minorCategory].map((detail) => (
                    <SelectItem key={detail} value={detail}>
                      {detail}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          {/* Active Filters */}
          {(majorCategory && majorCategory !== "all") || (middleCategory && middleCategory !== "all") || (minorCategory && minorCategory !== "all") || (detailCategory && detailCategory !== "all") ? (
            <div className="flex items-center gap-2 mt-4">
              <span className="text-sm text-gray-600">필터:</span>
              {majorCategory && majorCategory !== "all" && (
                <Badge variant="secondary" className="gap-1">
                  {majorCategory}
                  <X
                    className="size-3 cursor-pointer"
                    onClick={() => setMajorCategory("")}
                  />
                </Badge>
              )}
              {middleCategory && middleCategory !== "all" && (
                <Badge variant="secondary" className="gap-1">
                  {middleCategory}
                  <X
                    className="size-3 cursor-pointer"
                    onClick={() => setMiddleCategory("")}
                  />
                </Badge>
              )}
              {minorCategory && minorCategory !== "all" && (
                <Badge variant="secondary" className="gap-1">
                  {minorCategory}
                  <X
                    className="size-3 cursor-pointer"
                    onClick={() => setMinorCategory("")}
                  />
                </Badge>
              )}
              {detailCategory && detailCategory !== "all" && (
                <Badge variant="secondary" className="gap-1">
                  {detailCategory}
                  <X
                    className="size-3 cursor-pointer"
                    onClick={() => setDetailCategory("")}
                  />
                </Badge>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMajorCategory("");
                  setMiddleCategory("");
                  setMinorCategory("");
                  setDetailCategory("");
                }}
              >
                전체 초기화
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Group List */}
      <div className="container mx-auto px-4 py-8">
        <div className="mb-4 text-sm text-gray-600">
          <span>총 {filteredGroups.length}개의 그룹</span>
        </div>

        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-white rounded-lg shadow border p-6 space-y-4">
                <div className="flex items-start justify-between">
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-6 w-16 rounded-full" />
                </div>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
                <div className="flex gap-2 pt-4">
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-5 w-16" />
                </div>
                <div className="border-t pt-4 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-8 w-8 rounded-full" />
                    <Skeleton className="h-4 w-20" />
                  </div>
                  <Skeleton className="h-9 w-24 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-gray-500 text-lg mb-4">검색 결과가 없습니다.</p>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(true)}>
              새 그룹 만들기
            </Button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGroups.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                onJoinRequest={handleJoinRequest}
                isLoggedIn={isLoggedIn}
                onLoginRequired={() => setIsLoginDialogOpen(true)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Create Group Dialog */}
      <CreateGroupDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}

      />

      {/* Login Dialog */}
      <LoginDialog
        open={isLoginDialogOpen}
        onOpenChange={setIsLoginDialogOpen}

        onSignupClick={handleSignupClick}
      />
    </div>
  );
}