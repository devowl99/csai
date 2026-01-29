import { useState, useEffect } from "react";
import { Header } from "@/app/components/Header";
import { useNavigation } from "@/app/contexts/NavigationContext";
import { interviewService, Question } from "@/services/interviewService";
import { Button } from "@/app/components/ui/button";
import { Card } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { Checkbox } from "@/app/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/app/components/ui/tabs";
import { Separator } from "@/app/components/ui/separator";
import { ArrowLeft, Video, CheckSquare, Loader2, Monitor, User, Briefcase, LayoutGrid } from "lucide-react";

export function InterviewPrepPage() {
    const { navigateTo, selectedGroupId } = useNavigation();

    const [questions, setQuestions] = useState<Question[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [isCreatingSession, setIsCreatingSession] = useState(false);

    useEffect(() => {
        const loadQuestions = async () => {
            setIsLoading(true);
            try {
                const data = await interviewService.getQuestions();
                setQuestions(data);
                // Default select all? Or none? Let's select none.
            } catch (error) {
                console.error("Failed to load questions:", error);
            } finally {
                setIsLoading(false);
            }
        };
        loadQuestions();
    }, []);

    const handleToggle = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const handleSelectAll = (topic?: string) => {
        const targets = topic
            ? questions.filter(q => q.topic === topic)
            : questions;

        const targetIds = targets.map(q => q.id);
        const allSelected = targetIds.every(id => selectedIds.includes(id));

        if (allSelected) {
            // Unselect these
            setSelectedIds(prev => prev.filter(id => !targetIds.includes(id)));
        } else {
            // Select these
            const newIds = new Set([...selectedIds, ...targetIds]);
            setSelectedIds(Array.from(newIds));
        }
    };

    const handleStartInterview = async () => {
        if (selectedIds.length === 0) {
            alert("최소 1개의 질문을 선택해주세요.");
            return;
        }

        setIsCreatingSession(true);
        try {
            // Use startSession instead of createSession
            await interviewService.startSession(selectedGroupId || "1");
            // Navigate to interview room
            navigateTo("interview");
        } catch (error) {
            alert("세션 생성에 실패했습니다.");
            setIsCreatingSession(false);
        }
    };

    const categories = [
        { id: "all", label: "전체", icon: LayoutGrid },
        { id: "common", label: "인성/공통", icon: User },
        { id: "tech", label: "기술(CS)", icon: Monitor },
        { id: "project", label: "프로젝트", icon: Briefcase },
    ];

    const filteredQuestions = (category: string) => {
        if (category === "all") return questions;
        // Map category IDs to topic values
        const topicMap: Record<string, string> = {
            'common': 'Common',
            'tech': 'Network', // or 'Database', 'Algorithm' depending on your data
            'project': 'Project'
        };
        const targetTopic = topicMap[category];
        return targetTopic ? questions.filter(q => q.topic === targetTopic || q.topic.includes(category)) : questions;
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-gray-50">
                <Header />
                <div className="flex justify-center items-center h-[calc(100vh-64px)]">
                    <Loader2 className="h-12 w-12 animate-spin text-blue-500" />
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            <Header />

            <div className="container mx-auto px-4 py-8">
                <div className="max-w-6xl mx-auto">
                    {/* Header Steps */}
                    <div className="mb-8 flex items-center justify-between">
                        <div>
                            <Button variant="ghost" className="gap-2 mb-2 p-0 h-auto hover:bg-transparent" onClick={() => navigateTo("group")}>
                                <ArrowLeft className="size-4" />
                                그룹 상세로 돌아가기
                            </Button>
                            <h1 className="text-2xl font-bold">면접 질문 선택</h1>
                            <p className="text-gray-600">이번 세션에서 연습할 질문들을 선택해주세요.</p>
                        </div>
                        <div className="flex items-center gap-4 text-sm font-medium text-gray-500">
                            <span className="text-blue-600">1. 질문 선택</span>
                            <span className="text-gray-300">/</span>
                            <span>2. 화상 면접</span>
                            <span className="text-gray-300">/</span>
                            <span>3. AI 피드백</span>
                        </div>
                    </div>

                    <div className="grid lg:grid-cols-3 gap-8">
                        {/* Left: Questions */}
                        <Card className="lg:col-span-2 p-6 min-h-[600px] flex flex-col">
                            <Tabs defaultValue="all" className="w-full flex-1 flex flex-col">
                                <div className="flex items-center justify-between mb-4">
                                    <TabsList>
                                        {categories.map(cat => (
                                            <TabsTrigger key={cat.id} value={cat.id} className="gap-2">
                                                <cat.icon className="size-4" />
                                                {cat.label}
                                            </TabsTrigger>
                                        ))}
                                    </TabsList>
                                </div>

                                {categories.map(cat => (
                                    <TabsContent key={cat.id} value={cat.id} className="flex-1 mt-0">
                                        <div className="flex justify-between items-center mb-4 px-1">
                                            <span className="text-sm text-gray-500">
                                                총 {filteredQuestions(cat.id).length}개의 질문
                                            </span>
                                            <Button variant="outline" size="sm" onClick={() => handleSelectAll(cat.id === 'all' ? undefined : cat.id)}>
                                                <CheckSquare className="size-4 mr-2" />
                                                {cat.label} 전체 선택
                                            </Button>
                                        </div>

                                        <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2">
                                            {filteredQuestions(cat.id).map(q => (
                                                <div
                                                    key={q.id}
                                                    className={`
                                                flex items-start gap-4 p-4 rounded-lg border cursor-pointer transition-colors
                                                ${selectedIds.includes(q.id) ? 'bg-blue-50 border-blue-200' : 'bg-white hover:bg-gray-50'}
                                            `}
                                                    onClick={() => handleToggle(q.id)}
                                                >
                                                    <Checkbox
                                                        checked={selectedIds.includes(q.id)}
                                                        onCheckedChange={() => handleToggle(q.id)}
                                                        className="mt-1"
                                                    />
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <Badge variant="secondary" className="text-xs">
                                                                {q.topic}
                                                            </Badge>
                                                        </div>
                                                        <p className="text-gray-900 font-medium">{q.question}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </TabsContent>
                                ))}
                            </Tabs>
                        </Card>

                        {/* Right: Summary */}
                        <div className="space-y-6">
                            <Card className="p-6 sticky top-8">
                                <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                                    <Briefcase className="size-5 text-blue-600" />
                                    선택된 질문
                                </h3>

                                <div className="bg-gray-50 rounded-lg p-4 mb-6">
                                    <div className="text-center">
                                        <span className="text-3xl font-bold text-blue-600">{selectedIds.length}</span>
                                        <span className="text-gray-500">개 선택됨</span>
                                    </div>
                                </div>

                                <div className="space-y-3 mb-6">
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-600">인성/공통</span>
                                        <span className="font-medium">{selectedIds.filter(id => questions.find(q => q.id === id)?.topic === 'Common').length}</span>
                                    </div>
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-600">기술(CS)</span>
                                        <span className="font-medium">{selectedIds.filter(id => questions.find(q => q.id === id)?.topic.includes('Network') || questions.find(q => q.id === id)?.topic.includes('Database') || questions.find(q => q.id === id)?.topic.includes('Algorithm')).length}</span>
                                    </div>
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-600">프로젝트</span>
                                        <span className="font-medium">{selectedIds.filter(id => questions.find(q => q.id === id)?.topic === 'Project').length}</span>
                                    </div>
                                    <Separator />
                                    <div className="flex justify-between text-sm font-bold">
                                        <span>예상 소요 시간</span>
                                        <span>약 {selectedIds.length * 5}분</span>
                                    </div>
                                </div>

                                <Button
                                    className="w-full gap-2"
                                    size="lg"
                                    onClick={handleStartInterview}
                                    disabled={selectedIds.length === 0 || isCreatingSession}
                                >
                                    {isCreatingSession ? (
                                        <>
                                            <Loader2 className="size-4 animate-spin" />
                                            세션 생성 중...
                                        </>
                                    ) : (
                                        <>
                                            <Video className="size-4" />
                                            면접 연습 시작하기
                                        </>
                                    )}
                                </Button>
                                <p className="text-xs text-center text-gray-500 mt-3">
                                    모든 참여자가 준비되면 시작해주세요.
                                </p>
                            </Card>

                            <Card className="p-6 bg-blue-50 border-blue-100">
                                <h4 className="font-bold text-sm text-blue-800 mb-2">💡 팁</h4>
                                <ul className="text-sm text-blue-700 space-y-1 list-disc list-inside">
                                    <li>모든 질문에 대해 꼬리 질문이 이어질 수 있습니다.</li>
                                    <li>실제 면접처럼 두괄식으로 답변하는 것을 권장합니다.</li>
                                    <li>화면 공유가 필요한 경우 미리 준비해주세요.</li>
                                </ul>
                            </Card>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
