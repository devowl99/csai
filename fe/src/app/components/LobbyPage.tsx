import { useState, useMemo } from "react";
import { Plus, X, Filter } from "lucide-react";
import { GroupCardSkeletonGrid } from "@/app/components/ui/skeleton";
import { useAuth } from "@/app/contexts/AuthContext";
import { Header } from "@/app/components/Header";
import { Footer } from "@/app/components/Footer"; // 푸터 임포트 추가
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

// NCS 기반 IT 직무 분류 체계 (원본 유지)
const NCS_HIERARCHY: any = {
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

export function LobbyPage() {
  const { isLoggedIn, user } = useAuth();
  const { groups, addGroup, isLoading } = useGroups();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);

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
      createdBy: user?.nickname || "나",
      createdAt: "방금 전",
      status: "recruiting"
    };
    addGroup(group);
    alert("그룹이 생성되었습니다!");
  };

  const handleJoinRequest = (groupId: string) => {
    if (!isLoggedIn) {
      setIsLoginDialogOpen(true);
      return;
    }
    alert(`그룹 ${groupId}에 참여 신청했습니다. 그룹장의 승인을 기다려주세요.`);
  };

  const handleSignupClick = () => {
    setIsLoginDialogOpen(false);
    navigateTo("signup");
  };

  const filteredGroups = useMemo(() => {
    return groups.filter((group) => {
      if (group.status === "full") return false;
      if (isLoggedIn && user && group.createdBy === user.nickname) return false;

      const matchesCategory =
        !majorCategory || majorCategory === "all" ||
        group.categories.some((category) => {
          const [major, middle, minor, detail] = category.split("/");
          return (
            major === majorCategory &&
            (!middleCategory || middleCategory === "all" || middle === middleCategory) &&
            (!minorCategory || minorCategory === "all" || minor === minorCategory) &&
            (!detailCategory || detailCategory === "all" || detail === detailCategory)
          );
        });
      return matchesCategory;
    });
  }, [groups, majorCategory, middleCategory, minorCategory, detailCategory, isLoggedIn, user]);

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col">
      <Header />

      <div className="flex-1">
        {/* Hero & Filters Section */}
        <div className="bg-white border-b shadow-sm">
          <div className="max-w-6xl mx-auto px-6 py-10 md:py-14">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-10">
              <div>
                <h1 className="text-3xl md:text-4xl font-black text-gray-900 mb-3 tracking-tight">스터디 그룹 로비</h1>
                <p className="text-gray-500 text-lg font-medium">
                  원하는 직무의 스터디 그룹을 찾거나, 새로운 그룹을 만들어보세요.
                </p>
              </div>
              <Button
                size="lg"
                className="gap-2 px-8 h-14 rounded-2xl font-bold shadow-lg shadow-blue-100 hover:scale-105 transition-transform"
                onClick={() => {
                  if (!isLoggedIn) {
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

            <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Select value={majorCategory} onValueChange={setMajorCategory}>
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200">
                    <Filter className="size-4 mr-2 text-blue-500" />
                    <SelectValue placeholder="대분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {Object.keys(NCS_HIERARCHY).map((major) => (
                      <SelectItem key={major} value={major}>{major}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={middleCategory} onValueChange={setMiddleCategory}>
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200">
                    <SelectValue placeholder="중분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {majorCategory && majorCategory !== "all" &&
                      Object.keys(NCS_HIERARCHY[majorCategory]).map((middle) => (
                        <SelectItem key={middle} value={middle}>{middle}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>

                <Select value={minorCategory} onValueChange={setMinorCategory}>
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200">
                    <SelectValue placeholder="소분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {majorCategory && middleCategory && middleCategory !== "all" &&
                      Object.keys(NCS_HIERARCHY[majorCategory][middleCategory]).map((minor) => (
                        <SelectItem key={minor} value={minor}>{minor}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>

                <Select value={detailCategory} onValueChange={setDetailCategory}>
                  <SelectTrigger className="bg-white h-12 rounded-xl font-semibold border-gray-200">
                    <SelectValue placeholder="세분류" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    {majorCategory && middleCategory && minorCategory && minorCategory !== "all" &&
                      NCS_HIERARCHY[majorCategory][middleCategory][minorCategory].map((detail: string) => (
                        <SelectItem key={detail} value={detail}>{detail}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              {(majorCategory && majorCategory !== "all") || (middleCategory && middleCategory !== "all") || (minorCategory && minorCategory !== "all") || (detailCategory && detailCategory !== "all") ? (
                <div className="flex flex-wrap items-center gap-2 mt-6 pt-6 border-t border-gray-200/60">
                  <span className="text-sm font-bold text-gray-400 mr-2 uppercase tracking-tight">Active Filters</span>
                  {majorCategory && majorCategory !== "all" && (
                    <Badge variant="secondary" className="gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 border-blue-100 font-bold">
                      {majorCategory}
                      <X className="size-3.5 cursor-pointer hover:text-red-500 transition-colors" onClick={() => setMajorCategory("")} />
                    </Badge>
                  )}
                  {middleCategory && middleCategory !== "all" && (
                     <Badge variant="secondary" className="gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 border-blue-100 font-bold">
                       {middleCategory}
                       <X className="size-3.5 cursor-pointer hover:text-red-500 transition-colors" onClick={() => setMiddleCategory("")} />
                     </Badge>
                  )}
                  {minorCategory && minorCategory !== "all" && (
                     <Badge variant="secondary" className="gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 border-blue-100 font-bold">
                       {minorCategory}
                       <X className="size-3.5 cursor-pointer hover:text-red-500 transition-colors" onClick={() => setMinorCategory("")} />
                     </Badge>
                  )}
                  {detailCategory && detailCategory !== "all" && (
                     <Badge variant="secondary" className="gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 border-blue-100 font-bold">
                       {detailCategory}
                       <X className="size-3.5 cursor-pointer hover:text-red-500 transition-colors" onClick={() => setDetailCategory("")} />
                     </Badge>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-gray-400 font-bold hover:text-gray-900"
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
        </div>

        {/* Group List Section */}
        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="mb-8 flex items-center justify-between">
            <span className="text-sm font-bold text-gray-500 uppercase tracking-widest">
              {filteredGroups.length} 스터디 그룹 발견
            </span>
          </div>

          {isLoading ? (
            <GroupCardSkeletonGrid count={6} />
          ) : filteredGroups.length === 0 ? (
            <div className="text-center py-24 bg-white rounded-3xl border border-dashed border-gray-200 shadow-sm">
              <p className="text-gray-400 text-lg mb-6 font-medium">일치하는 검색 결과가 없습니다.</p>
              <Button variant="outline" className="font-bold border-gray-200" onClick={() => setIsCreateDialogOpen(true)}>
                새 그룹 만들기
              </Button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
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
      </div>

      {/* [변경 포인트] 최하단 푸터 추가 */}
      <Footer />

      <CreateGroupDialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen} onSave={handleCreateGroup} />
      <LoginDialog open={isLoginDialogOpen} onOpenChange={setIsLoginDialogOpen} />
    </div>
  );
}