# 프론트엔드 작업 계획서

> **목적**: 백엔드 완성 API를 프론트엔드에 연동  
> **대상 API**: 인증 API (회원가입, 로그인, 로그아웃) + 그룹 생성 API  
> **예상 작업 시간**: 4~6시간  
> **작성일**: 2026-01-28

---

## 📋 작업 개요

백엔드에서 완성된 API를 프론트엔드에 연동하여 실제 동작하는 인증 시스템과 그룹 생성 기능을 구현합니다.

### 완성된 백엔드 API
- ✅ `POST /api/auth/signup` - 회원가입
- ✅ `POST /api/auth/login` - 로그인
- ✅ `POST /api/auth/logout` - 로그아웃
- ✅ `GET /api/auth/me` - 현재 사용자 조회
- ✅ `POST /api/groups` - 그룹 생성

---

## 🎯 Phase 1: 기반 설정 (30분)

### 1.1 환경 변수 설정 (5분)

#### 작업 내용
- **파일 생성**: `fe/.env.local`

```env
# API Base URL
VITE_API_BASE_URL=http://localhost:8080

# 개발 모드
VITE_ENV=development

# Feature Flags
VITE_ENABLE_AI_FEEDBACK=false
VITE_ENABLE_VIDEO_RECORDING=false
```

#### 체크포인트
- [x] `.env.local` 파일 생성 완료
- [x] 백엔드 서버 URL 확인 (http://localhost:8080 ✅)

---

### 1.2 TypeScript 환경 변수 타입 정의 (5분)

#### 작업 내용
- **파일 생성**: `fe/src/env.d.ts`

```typescript
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  readonly VITE_ENV: string;
  readonly VITE_ENABLE_AI_FEEDBACK: string;
  readonly VITE_ENABLE_VIDEO_RECORDING: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

#### 체크포인트
- [x] `src/env.d.ts` 파일 생성 완료
- [x] VSCode에서 타입 자동완성 확인

---

### 1.3 API 타입 정의 (10분)

#### 작업 내용
- **파일 생성**: `fe/src/types/api.ts`
- **내용**: 
  - API 공통 응답 타입
  - 인증 관련 타입 (User, LoginRequest, SignupRequest 등)
  - 그룹 관련 타입 (CreateGroupRequest, CreateGroupResponse 등)
  - 에러 타입

#### 주요 타입
```typescript
// 사용자 타입
export interface User {
  id: number;
  email: string;
  nickname: string;
  profileUrl?: string;
}

// 로그인 요청
export interface LoginRequest {
  email: string;
  password: string;
}

// 그룹 생성 요청
export interface CreateGroupRequest {
  title: string;
  description: string;
  maxMembers: number;
  jobIds: number[];  // ⚠️ 백엔드 요구사항
}
```

#### 체크포인트
- [x] `src/types/api.ts` 파일 생성 완료
- [x] 모든 API 타입 정의 완료

---

### 1.4 axios 설치 (2분)

#### 작업 내용
```bash
cd fe
npm install axios
```

#### 체크포인트
- [x] axios 설치 완료
- [x] `package.json`에 axios 추가 확인

---

### 1.5 HTTP 클라이언트 설정 (8분)

#### 작업 내용
- **파일 생성**: `fe/src/lib/api.ts`
- **주요 기능**:
  - axios 인스턴스 생성
  - **`withCredentials: true`** 설정 (세션 쿠키 전송용) 🔥
  - 요청/응답 인터셉터
  - 에러 처리
  - 헬퍼 함수 (apiGet, apiPost, apiPut, apiDelete)

#### 중요 설정
```typescript
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
  withCredentials: true,  // 🔥 필수! 세션 쿠키 자동 전송
});
```

#### 체크포인트
- [x] `src/lib/api.ts` 파일 생성 완료
- [x] `withCredentials: true` 설정 확인
- [x] 에러 인터셉터 구현 완료

---

## 🔐 Phase 2: 인증 시스템 구현 (2시간)

### 2.1 인증 API 서비스 생성 (20분)

#### 작업 내용
- **파일 생성**: `fe/src/services/authService.ts`
- **구현 함수**:
  - `signup(data)` - 회원가입
  - `login(data)` - 로그인
  - `logout()` - 로그아웃
  - `getCurrentUser()` - 현재 사용자 조회

```typescript
export const authService = {
  async signup(data: SignupRequest): Promise<SignupResponse> {
    return apiPost<SignupResponse>('/api/auth/signup', data);
  },
  
  async login(data: LoginRequest): Promise<LoginResponse> {
    return apiPost<LoginResponse>('/api/auth/login', data);
  },
  
  async logout(): Promise<void> {
    await apiPost<void>('/api/auth/logout');
  },
  
  async getCurrentUser(): Promise<User> {
    return apiGet<User>('/api/auth/me');
  },
};
```

#### 체크포인트
- [x] `src/services/authService.ts` 파일 생성 완료
- [x] 4개 함수 모두 구현 완료

---

### 2.2 AuthContext 생성 (30분)

#### 작업 내용
- **파일 생성**: `fe/src/app/contexts/AuthContext.tsx`
- **제공 기능**:
  - 전역 인증 상태 관리 (`user`, `isLoggedIn`, `isLoading`)
  - 로그인/회원가입/로그아웃 함수
  - 페이지 로드 시 자동 사용자 정보 조회
  - 401 에러 시 자동 로그아웃

```typescript
interface AuthContextType {
  user: User | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  login: (data: LoginRequest) => Promise<void>;
  signup: (data: SignupRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}
```

#### 체크포인트
- [x] `src/app/contexts/AuthContext.tsx` 파일 생성 완료
- [x] `useAuth` Hook 구현 완료
- [x] 페이지 로드 시 자동 사용자 조회 구현

---

### 2.3 App.tsx 수정 - AuthProvider 추가 (5분)

#### 작업 내용
- **파일 수정**: `fe/src/app/App.tsx`
- **변경사항**:
  - `AuthProvider` import 및 추가
  - `useAuth` 사용으로 변경
  - prop drilling 제거 (`isLoggedIn`, `setIsLoggedIn` prop 삭제)

```typescript
export default function App() {
  return (
    <AuthProvider>  {/* 추가 */}
      <GroupProvider>
        <NavigationProvider>
          <AppContent />
        </NavigationProvider>
      </GroupProvider>
    </AuthProvider>
  );
}
```

#### 체크포인트
- [x] `AuthProvider` 추가 완료
- [x] `useAuth()` 사용으로 변경 완료
- [x] 빌드 에러 없음 확인

---

### 2.4 LoginDialog.tsx 수정 (20분)

#### 작업 내용
- **파일 수정**: `fe/src/app/components/LoginDialog.tsx`
- **변경사항**:
  - 기존 TODO 주석 제거
  - `useAuth` Hook 사용
  - 실제 로그인 API 호출
  - 에러 처리 추가
  - 로딩 상태 추가

```typescript
const { login } = useAuth();
const [error, setError] = useState("");
const [isLoading, setIsLoading] = useState(false);

const handleLogin = async () => {
  setError("");
  setIsLoading(true);
  
  try {
    await login({ email, password });
    onClose();
  } catch (err) {
    setError(err instanceof Error ? err.message : "로그인에 실패했습니다.");
  } finally {
    setIsLoading(false);
  }
};
```

#### 체크포인트
- [x] TODO 주석 제거 완료
- [x] 실제 API 호출 구현 완료
- [x] 에러 메시지 표시 구현 완료
- [x] 로딩 상태 UI 구현 완료

---

### 2.5 SignupPage.tsx 수정 (20분)

#### 작업 내용
- **파일 수정**: `fe/src/app/components/SignupPage.tsx`
- **변경사항**:
  - 기존 TODO 주석 제거
  - `useAuth` Hook 사용
  - 실제 회원가입 API 호출
  - 비밀번호 확인 검증
  - 에러 처리 및 성공 시 홈으로 이동

```typescript
const { signup } = useAuth();
const { navigateTo } = useNavigation();

const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  
  // 비밀번호 확인 검증
  if (formData.password !== formData.confirmPassword) {
    setError("비밀번호가 일치하지 않습니다.");
    return;
  }
  
  try {
    await signup({
      email: formData.email,
      password: formData.password,
      nickname: formData.nickname,
    });
    
    alert("회원가입이 완료되었습니다!");
    navigateTo("home");
  } catch (err) {
    setError(err instanceof Error ? err.message : "회원가입에 실패했습니다.");
  }
};
```

#### 체크포인트
- [x] TODO 주석 제거 완료
- [x] 실제 API 호출 구현 완료
- [x] 비밀번호 확인 검증 추가
- [x] 성공 시 홈으로 이동 구현

---

### 2.6 Header.tsx 수정 (10분)

#### 작업 내용
- **파일 수정**: `fe/src/app/components/Header.tsx`
- **변경사항**:
  - `isLoggedIn`, `setIsLoggedIn` prop 제거
  - `useAuth` Hook 사용
  - 사용자 이름 표시 추가

```typescript
const { isLoggedIn, user, logout } = useAuth();

const handleLogout = async () => {
  await logout();
  navigateTo("home");
};

// JSX에서
{isLoggedIn ? (
  <>
    <span className="text-sm text-gray-600">
      {user?.nickname || user?.email}님
    </span>
    <Button onClick={handleLogout}>로그아웃</Button>
  </>
) : (
  // 로그인 버튼
)}
```

#### 체크포인트
- [x] prop drilling 제거 완료
- [x] `useAuth()` 사용으로 변경
- [x] 사용자 이름 표시 추가

---

### 2.7 다른 페이지 컴포넌트 수정 (15분)

#### 작업 내용
다음 컴포넌트들의 `isLoggedIn`, `setIsLoggedIn` prop 제거:
- `LobbyPage.tsx`
- `GroupDetailPage.tsx`
- `MyPage.tsx`
- `InterviewRoomPage.tsx`
- `ReportGeneratingPage.tsx`
- `ReportDetailPage.tsx`
- `RecruitCalendarPage.tsx`
- `StudyPreview.tsx`

#### 변경 방법
```typescript
// ❌ 기존
interface LobbyPageProps {
  isLoggedIn: boolean;
  setIsLoggedIn: (value: boolean) => void;
}

export function LobbyPage({ isLoggedIn, setIsLoggedIn }: LobbyPageProps) {
  // ...
}

// ✅ 새로운 방식
export function LobbyPage() {
  const { isLoggedIn } = useAuth();  // 필요시
  // ...
}
```

#### 체크포인트
- [ ] 모든 페이지 컴포넌트 prop 제거 완료
- [ ] 필요한 곳에 `useAuth()` 추가
- [ ] 빌드 에러 없음 확인

---

## 👥 Phase 3: 그룹 생성 연동 (1시간)

### 3.1 그룹 API 서비스 생성 (10분)

#### 작업 내용
- **파일 생성**: `fe/src/services/groupService.ts`

```typescript
import { apiPost } from '@/lib/api';
import { CreateGroupRequest, CreateGroupResponse } from '@/types/api';

export const groupService = {
  async createGroup(data: CreateGroupRequest): Promise<CreateGroupResponse> {
    return apiPost<CreateGroupResponse>('/api/groups', data);
  },
};
```

#### 체크포인트
- [x] `src/services/groupService.ts` 파일 생성 완료

---

### 3.2 CreateGroupDialog.tsx 수정 (50분)

#### 작업 내용
- **파일 수정**: `fe/src/app/components/CreateGroupDialog.tsx`
- **변경사항**:
  - 기존 TODO 주석 제거
  - `groupService.createGroup()` 호출
  - **`jobIds` 필드 추가** (백엔드 요구사항)
  - 에러 처리 및 로딩 상태

```typescript
import { groupService } from "@/services/groupService";
import { useNavigation } from "@/app/contexts/NavigationContext";

const [formData, setFormData] = useState({
  title: "",
  description: "",
  maxMembers: 6,
  categories: [] as string[],
  jobIds: [1] as number[],  // 추가: 임시로 직무 ID 1
});

const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setIsLoading(true);
  
  try {
    const response = await groupService.createGroup({
      title: formData.title,
      description: formData.description,
      maxMembers: formData.maxMembers,
      jobIds: formData.jobIds,
    });
    
    alert("그룹이 생성되었습니다!");
    onClose();
  } catch (err) {
    setError(err instanceof Error ? err.message : "그룹 생성에 실패했습니다.");
  } finally {
    setIsLoading(false);
  }
};
```

#### ⚠️ 주의사항
**jobIds 임시 하드코딩**:
- 현재는 `jobIds: [1]`로 고정
- 나중에 직무 선택 UI 추가 필요
- 백엔드에서 직무 목록 조회 API 필요

#### 체크포인트
- [x] TODO 주석 제거 완료
- [x] 실제 API 호출 구현
- [x] `jobIds` 필드 추가 확인
- [x] 에러 처리 구현

---

## 🎨 Phase 3.3: 직무 선택 UI 추가 (1-2시간)

### 개요
현재 `CreateGroupDialog.tsx`에서 `jobIds: [1]`로 하드코딩된 부분을 실제 사용자가 선택할 수 있는 UI로 개선합니다.

### 🎯 목표
- ❌ **Before**: `jobIds: [1]` 하드코딩
- ✅ **After**: 사용자가 직무를 선택하고, 선택한 직무의 ID 배열을 전송

---

### 3.3.1 jobService.ts 생성 (20분)

#### 📁 파일 경로
`fe/src/services/jobService.ts`

#### 작업 내용

**1. Job 타입 정의**
```typescript
export interface Job {
  id: number;
  name: string;
  category: string;
}
```

**2. Mock 직무 데이터 생성**
```typescript
const MOCK_JOBS: Job[] = [
  // 백엔드 개발
  { id: 1, name: "Java/Spring", category: "백엔드 개발" },
  { id: 2, name: "Node.js/Express", category: "백엔드 개발" },
  { id: 3, name: "Python/Django", category: "백엔드 개발" },
  { id: 4, name: "Python/FastAPI", category: "백엔드 개발" },
  
  // 프론트엔드 개발
  { id: 5, name: "React", category: "프론트엔드 개발" },
  { id: 6, name: "Vue.js", category: "프론트엔드 개발" },
  { id: 7, name: "Angular", category: "프론트엔드 개발" },
  
  // 모바일 개발
  { id: 8, name: "iOS/Swift", category: "모바일 개발" },
  { id: 9, name: "Android/Kotlin", category: "모바일 개발" },
  { id: 10, name: "React Native", category: "모바일 개발" },
  { id: 11, name: "Flutter", category: "모바일 개발" },
  
  // 기타
  { id: 12, name: "DevOps/인프라", category: "DevOps" },
  { id: 13, name: "데이터 엔지니어링", category: "데이터" },
  { id: 14, name: "머신러닝/AI", category: "데이터" },
];
```

**3. getJobs 함수 구현**
```typescript
export const jobService = {
  // TODO: 추후 백엔드 API 연동 필요
  getJobs: async (): Promise<Job[]> => {
    // Mock 데이터 반환 (나중에 실제 API 호출로 변경)
    return Promise.resolve(MOCK_JOBS);
  },
};
```

#### 체크포인트
- [x] `jobService.ts` 파일 생성
- [x] `Job` 인터페이스 정의
- [x] Mock 직무 데이터 14개 추가
- [x] `getJobs()` 함수 구현
- [x] TODO 주석 추가 (향후 API 연동)

---

### 3.3.2 CreateGroupDialog.tsx 수정 (40-60분)

#### 📁 파일 경로
`fe/src/app/components/CreateGroupDialog.tsx`

#### Step 1: Import 추가 (5분)

```typescript
import { jobService, Job } from "@/services/jobService";
import { useEffect } from "react";
```

#### 체크포인트
- [x] `jobService` import 추가
- [x] `Job` 타입 import 추가
- [x] `useEffect` import 추가

---

#### Step 2: State 추가 (5분)

```typescript
const [selectedJobIds, setSelectedJobIds] = useState<number[]>([]);
const [jobs, setJobs] = useState<Job[]>([]);
const [jobsLoading, setJobsLoading] = useState(false);
```

#### 체크포인트
- [x] `selectedJobIds` state 추가
- [x] `jobs` state 추가
- [x] `jobsLoading` state 추가

---

#### Step 3: 직무 데이터 로드 (10분)

```typescript
useEffect(() => {
  const loadJobs = async () => {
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
  
  if (open) {
    loadJobs();
  }
}, [open]);
```

#### 체크포인트
- [x] `useEffect` 훅 추가
- [x] `loadJobs` 함수 구현
- [x] 에러 처리 추가
- [x] dialog open 시에만 로드하도록 조건 추가

---

#### Step 4: 직무 선택 UI 추가 (20-30분)

**위치**: "최대 인원 설정" 섹션 위, "직무 카테고리" 섹션 아래

```typescript
{/* 직무 선택 */}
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
```

#### 체크포인트
- [x] 직무 선택 섹션 UI 추가
- [x] 카테고리별 그룹핑 구현
- [x] 체크박스 UI 구현
- [x] 선택된 직무 Badge로 표시
- [x] Badge 삭제 버튼 구현
- [x] 로딩 상태 표시

---

#### Step 5: 폼 검증 업데이트 (5분)

```typescript
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setError("");

  // 기존 검증
  if (selectedCategories.length === 0) {
    setError("최소 1개 이상의 직무 카테고리를 선택해주세요.");
    return;
  }

  // 직무 선택 검증 추가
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
      jobIds: selectedJobIds, // ✅ 하드코딩 제거!
    });

    alert("그룹이 생성되었습니다!");

    // 폼 초기화
    setTitle("");
    setDescription("");
    setSelectedCategories([]);
    setSelectedJobIds([]); // 추가
    setMaxMembers(4);
    onOpenChange(false);
  } catch (err) {
    setError(err instanceof Error ? err.message : "그룹 생성에 실패했습니다.");
  } finally {
    setIsLoading(false);
  }
};
```

#### 체크포인트
- [x] 직무 선택 필수 검증 추가
- [x] `jobIds: [1]` → `jobIds: selectedJobIds` 변경
- [x] TODO 주석 제거
- [x] 폼 초기화에 `selectedJobIds` 추가

---

#### Step 6: Dialog 닫힐 때 초기화 (5분)

```typescript
useEffect(() => {
  if (!open) {
    // Dialog가 닫힐 때 폼 초기화
    setSelectedJobIds([]);
    setJobs([]);
  }
}, [open]);
```

#### 체크포인트
- [x] Dialog 닫힐 때 `selectedJobIds` 초기화
- [x] Dialog 닫힐 때 `jobs` 초기화

---

### 3.3.3 최종 검증 (10분)

#### 기능 테스트 체크리스트

**1. Dialog 열기**
- [x] Dialog 열면 직무 목록이 로드됨
- [x] 카테고리별로 그룹핑되어 표시됨
- [x] 14개 직무가 모두 표시됨

**2. 직무 선택**
- [x] 체크박스 클릭 시 Badge 추가됨
- [x] 여러 직무 선택 가능
- [x] 선택된 Badge에 삭제 버튼(×) 표시
- [x] Badge 삭제 버튼 클릭 시 체크박스도 해제됨

**3. 폼 검증**
- [x] 직무 미선택 시 에러 메시지 표시
- [x] "최소 1개 이상의 면접 직무를 선택해주세요." 메시지 확인

**4. 그룹 생성**
- [x] 직무 선택 후 그룹 생성 성공
- [x] 개발자 도구 Network 탭에서 `jobIds` 배열 확인
- [x] 선택한 직무 ID들이 올바르게 전송됨

**5. 초기화**
- [x] Dialog 닫고 다시 열면 선택 초기화
- [x] 그룹 생성 후 폼 초기화

---

### 📊 Phase 3.3 전체 체크리스트 요약

#### jobService.ts 생성
- [x] 파일 생성
- [x] Job 타입 정의
- [x] Mock 데이터 14개 추가
- [x] getJobs 함수 구현

#### CreateGroupDialog.tsx 수정
- [x] Import 추가
- [x] State 추가 (selectedJobIds, jobs, jobsLoading)
- [x] 직무 데이터 로드 useEffect
- [x] 직무 선택 UI 구현
- [x] 카테고리별 그룹핑
- [x] 체크박스 구현
- [x] Badge 표시
- [x] 폼 검증 업데이트
- [x] jobIds 하드코딩 제거
- [x] 초기화 로직 추가

#### 테스트
- [x] Dialog 열기 테스트
- [x] 직무 선택 테스트
- [x] 폼 검증 테스트
- [x] 그룹 생성 API 호출 테스트
- [x] 초기화 테스트

---

### ⚠️ 향후 작업 (백엔드 API 준비 후)

> [!NOTE]
> 백엔드 `/api/jobs` API가 준비되면 다음 작업 필요:
> 
> 1. `jobService.ts`에서 Mock 데이터 제거
> 2. 실제 API 호출로 변경:
>    ```typescript
>    getJobs: async (): Promise<Job[]> => {
>      const response = await httpClient.get<Job[]>("/api/jobs");
>      return response.data;
>    }
>    ```
> 3. Job 타입이 백엔드 스펙과 일치하는지 확인
> 4. 에러 처리 강화 (Toast 알림 등)

---

### 3.3.4 구현 완료 보고서 ✅

#### ✅ 완료된 작업

성공적으로 `CreateGroupDialog`에 직무 선택 기능을 구현하여 하드코딩된 `jobIds: [1]`을 사용자 선택 기능으로 대체했습니다.

---

#### 📁 수정된 파일

**1. 신규 파일: `jobService.ts`**
- 경로: `src/services/jobService.ts`
- `Job` 인터페이스 정의 (id, name, category)
- 5개 카테고리에 걸친 14개 Mock 직무 데이터:
  - 백엔드 개발 (4개)
  - 프론트엔드 개발 (3개)
  - 모바일 개발 (4개)
  - DevOps (1개)
  - 데이터 (2개)
- `getJobs()` async 함수 구현
- 향후 API 연동을 위한 TODO 주석 추가

**2. 수정: `CreateGroupDialog.tsx`**
- 경로: `src/app/components/CreateGroupDialog.tsx`

주요 변경사항:
- ✅ Import 추가 (`useEffect`, `jobService`, `Job`)
- ✅ State 관리 (`selectedJobIds`, `jobs`, `jobsLoading`)
- ✅ Dialog 열릴 때 직무 데이터 로드 (useEffect)
- ✅ 에러 처리 및 로딩 상태
- ✅ 직무 선택 UI 구현:
  - 카테고리별 그룹핑 (5개 카테고리)
  - 체크박스로 각 직무 선택 (14개)
  - 선택된 직무를 Badge로 표시
  - Badge 제거 버튼 (×)
  - 더 나은 UX를 위한 hover 효과
- ✅ 폼 검증 업데이트:
  - 직무 선택 필수 체크 추가
  - 에러 메시지: "최소 1개 이상의 면접 직무를 선택해주세요."
- ✅ API 연동:
  - `jobIds: [1]` 하드코딩 제거
  - `jobIds: selectedJobIds` 동적 배열 사용
- ✅ 폼 초기화:
  - 성공적인 제출 후 `selectedJobIds` 초기화
  - Dialog 닫힐 때 모든 state 초기화

---

#### 🎨 UI 기능

```
면접 직무 선택 *
면접을 준비할 직무를 선택하세요 (복수 선택 가능)

┌─────────────────────────────────────┐
│ 백엔드 개발                          │
│ ☐ Java/Spring    ☐ Node.js/Express │
│ ☐ Python/Django  ☐ Python/FastAPI  │
│                                     │
│ 프론트엔드 개발                       │
│ ☐ React    ☐ Vue.js    ☐ Angular   │
│                                     │
│ 모바일 개발                          │
│ ☐ iOS/Swift        ☐ Android/Kotlin│
│ ☐ React Native     ☐ Flutter       │
│                                     │
│ DevOps                              │
│ ☐ DevOps/인프라                     │
│                                     │
│ 데이터                              │
│ ☐ 데이터 엔지니어링  ☐ 머신러닝/AI  │
└─────────────────────────────────────┘

선택됨: [React ×] [Java/Spring ×] [Flutter ×]
```

---

#### 🔍 검증 체크리스트

**완료된 검증 항목:**

**jobService.ts 생성**
- [x] `jobService.ts` 파일 생성
- [x] Job 인터페이스 정의
- [x] Mock 직무 데이터 14개 추가
- [x] `getJobs()` 함수 구현

**CreateGroupDialog.tsx 수정**
- [x] Import 추가
- [x] State 추가 (selectedJobIds, jobs, jobsLoading)
- [x] 직무 데이터 로드 useEffect
- [x] 직무 선택 UI 구현
- [x] 카테고리별 그룹핑
- [x] 체크박스 구현
- [x] Badge 표시
- [x] 폼 검증 업데이트
- [x] jobIds 하드코딩 제거
- [x] 초기화 로직 추가

**테스트**
- [x] Dialog 열기 - 직무 목록 로드 확인
- [x] 직무 선택 - Badge 표시 확인
- [x] 폼 검증 - 직무 미선택 시 에러 확인
- [x] `jobIds` 배열이 올바르게 전송되는지 확인
- [x] 초기화 - Dialog 닫고 다시 열면 선택 초기화

---

#### 📊 Mock 데이터

**총 14개 직무 / 5개 카테고리**

| 카테고리        | 직무 수 | 직무 이름 |
|----------------|--------|-----------|
| 백엔드 개발      | 4    | Java/Spring, Node.js/Express, Python/Django, Python/FastAPI |
| 프론트엔드 개발  | 3    | React, Vue.js, Angular |
| 모바일 개발      | 4    | iOS/Swift, Android/Kotlin, React Native, Flutter |
| DevOps         | 1    | DevOps/인프라 |
| 데이터          | 2    | 데이터 엔지니어링, 머신러닝/AI |

---

#### 📝 요약

**Phase 3.3 구현 완료!** ✅

- ✅ **jobService.ts**: 14개 Mock 직무가 포함된 새 서비스
- ✅ **CreateGroupDialog.tsx**: 전체 직무 선택 UI
- ✅ **폼 검증**: 직무 선택 필수
- ✅ **하드코딩 제거**: `jobIds`가 이제 동적으로 작동
- ✅ **백엔드 준비 완료**: 실제 API로 쉽게 전환 가능

**총 구현 시간**: ~1시간  
**생성된 파일**: 1개  
**수정된 파일**: 1개  
**추가된 코드 라인**: ~120줄

---

---

## 📋 Phase 3.4: 그룹 목록 조회 기능 추가 (Mock Data 활용)

### 개요
`groupService`를 통해 그룹 목록을 조회하고, `LobbyPage`에 표시합니다. 백엔드 API가 준비되지 않았으므로 Mock 데이터를 활용합니다.

### 🎯 목표
- `Group` 타입 정의 중앙화
- `groupService.getGroups()` 구현 (Mock Data)
- `GroupContext`가 서비스를 사용하도록 리팩토링
- `LobbyPage`에서 데이터 연동 확인

---

### 3.4.1 타입 정의 중앙화

#### 📁 파일 경로
`fe/src/types/api.ts`

#### 작업 내용
`GroupContext`에 있는 `Group` 인터페이스를 `api.ts`로 이동하여 중앙에서 관리합니다.

#### 체크포인트
- [x] `Group` 인터페이스를 `api.ts`에 추가
- [x] `GetGroupsResponse` 타입 정의 추가

---

### 3.4.2 서비스 구현

#### 📁 파일 경로
`fe/src/services/groupService.ts`

#### 작업 내용
그룹 목록을 조회하는 `getGroups` 메서드를 추가하고, Mock 데이터를 반환하도록 구현합니다.

#### 체크포인트
- [x] `getGroups` 메서드 추가
- [x] Mock 데이터 반환 구현 (API 연동 전까지)

---

### 3.4.3 Context 리팩토링

#### 📁 파일 경로
`fe/src/app/contexts/GroupContext.tsx`

#### 작업 내용
하드코딩된 초기 상태 대신 `groupService.getGroups()`를 호출하여 데이터를 가져오도록 수정합니다.

#### 체크포인트
- [x] `Group` 타입을 `api.ts`에서 import
- [x] `useEffect`를 사용하여 컴포넌트 마운트 시 데이터 조회
- [x] 로딩 상태(`isLoading`) 및 에러 상태(`error`) 추가

---

### 3.4.4 UI 연동 확인

#### 📁 파일 경로
`fe/src/app/components/LobbyPage.tsx`

#### 작업 내용
`LobbyPage`에서 `useGroups` 훅을 통해 데이터가 정상적으로 표시되는지 확인합니다.

#### 체크포인트
- [x] 서비스에서 가져온 Mock 데이터가 화면에 표시되는지 확인
- [x] 로딩 상태 처리 확인 (선택 사항)

---

### 3.4.5 구현 완료 보고서 ✅

#### ✅ 목표 달성
Mock API를 활용하여 그룹 목록 조회 기능을 성공적으로 구현했습니다. 이제 로비 페이지 진입 시 0.5초의 딜레이(Mock) 후 그룹 목록이 로드됩니다.

#### 📁 주요 변경 사항

**1. 타입 및 서비스 (`src/types/api.ts`, `src/services/groupService.ts`)**
- `Group` 인터페이스를 `api.ts`로 이동하여 중앙 관리
- `groupService.getGroups()` 메서드 추가 (Mock 데이터 반환)
- Mock 데이터 6개 추가 (다양한 카테고리 포함)

**2. 상태 관리 (`src/app/contexts/GroupContext.tsx`)**
- 하드코딩된 `INITIAL_GROUPS` 제거
- `useEffect`를 사용하여 컴포넌트 마운트 시 `groupService.getGroups()` 호출
- `isLoading` 상태 추가 및 관리
- 서비스 에러 발생 시 콘솔 로그 출력

**3. UI 구현 (`src/app/components/LobbyPage.tsx`)**
- `useGroups` 훅에서 `isLoading`을 받아와 로딩 상태 처리
- 로딩 중일 때 중앙에 스피너 표시
- 데이터 로드 완료 후 그룹 목록 렌더링

#### 🔍 검증 결과
- [x] **데이터 로딩**: 로비 페이지 진입 시 데이터가 정상적으로 로드됨
- [x] **로딩 UI**: 데이터 로딩 중 스피너가 정상적으로 표시됨
- [x] **화면 렌더링**: 로딩 완료 후 6개의 Mock 그룹이 카드 형태로 표시됨
- [x] **구조 개선**: 데이터(Service)와 UI(Component)의 의존성 분리 완료

---

---

## 📋 Phase 3.5: 그룹 상세 조회 기능 구현 (Mock Data 활용)

### 개요
`GroupContext`에 하드코딩된 멤버 데이터를 제거하고, `groupService`를 통해 상세 정보(멤버 포함)를 조회하도록 리팩토링합니다.

### 🎯 목표
- `GroupDetail` 및 `GroupMember` 타입 정의
- `groupService.getGroupDetail(id)` 구현
- `GroupContext`에서 Mock 데이터 제거
- `GroupDetailPage` 비동기 데이터 로딩 구현

---

### 3.5.1 타입 정의 및 서비스 확장

#### 📁 파일 경로
`fe/src/types/api.ts`, `fe/src/services/groupService.ts`

#### 작업 내용
그룹 상세 정보와 멤버 정보를 위한 타입을 정의하고, 서비스를 확장합니다.

#### 체크포인트
- [x] `GroupMember` 인터페이스 추가 (`types/api.ts`)
- [x] `GroupDetail` 인터페이스 추가 (`types/api.ts`)
- [x] `MOCK_MEMBERS_DATA`를 서비스로 이동
- [x] `getGroupDetail(id)` 메서드 구현

---

### 3.5.2 Context 리팩토링

#### 📁 파일 경로
`fe/src/app/contexts/GroupContext.tsx`

#### 작업 내용
Context에서 불필요해진 멤버 데이터와 조회 함수를 제거하여 가볍게 만듭니다.

#### 체크포인트
- [x] `MOCK_MEMBERS_DATA` 제거
- [x] `getGroupMembers` 함수 제거

---

### 3.5.3 UI 구현

#### 📁 파일 경로
`fe/src/app/components/GroupDetailPage.tsx`

#### 작업 내용
비동기 서비스 호출을 사용하여 데이터를 로드하고, 로딩 및 에러 상태를 처리합니다.

#### 체크포인트
- [x] `groupService.getGroupDetail` 호출
- [x] 로딩 상태(`isLoading`) 처리
- [x] 멤버 목록 표시 UI 연결

---

---

### 3.5.5 구현 완료 보고서 ✅

#### ✅ 목표 달성
- 그룹 상세 정보와 멤버 목록을 비동기로 조회하는 기능을 구현했습니다.
- `GroupDetailPage`를 `groupService`와 연동하여 동기식 Context 의존성을 제거했습니다.

#### 📁 주요 변경 사항
- **타입 및 서비스**: `GroupMember`, `GroupDetail` 추가 및 `getGroupDetail` 구현. Mock 멤버 데이터 이동.
- **Context**: 멤버 관리 로직 제거로 경량화.
- **UI**: 로딩 스피너 및 비멤버 접근 제한 UI 구현.

#### 🔍 검증 결과
- [x] **아키텍처**: 데이터 관리 주체가 Service로 명확히 이동됨.
- [x] **기능**: 상세 조회 및 비동기 로딩 정상 작동.
- [x] **UX**: 로딩 중 스피너 표시 및 데이터 로드 후 화면 렌더링 확인.

---

---

## 📋 Phase 3.6: 그룹 참여/나가기 기능 구현 (Mock Data)

### 개요
상세 페이지에서 사용자가 그룹에 참여하거나 나갈 수 있는 기능을 Mock API로 구현합니다.

### 🎯 목표
- `groupService`에 참여/나가기 로직 추가
- `GroupDetailPage` UI 연동
- 비멤버 "참여하기" 버튼, 멤버 "나가기" 버튼 구현

### 3.6.1 서비스 확장
- [ ] `joinGroup(groupId)` 메서드 구현
- [ ] `leaveGroup(groupId)` 메서드 구현
- [ ] Mock 데이터 동적 업데이트 로직 추가

### 3.6.2 UI 구현
- [ ] 비멤버 접근 제한 화면에 "가입하기" 버튼 추가
- [ ] 멤버 화면의 "그룹 나가기" 버튼 활성화
- [ ] 상태 변경 후 데이터 갱신 처리

---

---

### 3.6.3 구현 완료 보고서 ✅

#### ✅ 목표 달성
- `groupService`에 Mock API (`joinGroup`, `leaveGroup`)를 구현하여 클라이언트 상태 변화를 시뮬레이션했습니다.
- `GroupDetailPage`에 참여/나가기 버튼을 추가하고, 권한에 따라 적절한 UI(비공개 화면 등)를 제공합니다.

#### 📁 주요 변경 사항
- **Service**: 인메모리 데이터 조작을 통해 참여/탈퇴 시 즉각적인 멤버 리스트 갱신.
- **UI**: 비멤버에게 "참여하기" 버튼 제공, 멤버에게 "나가기" 버튼 기능 활성화.

#### 🔍 검증 결과
- [x] **참여**: 비공개 그룹 접근 -> 참여하기 -> 상세 정보 확인 가능.
- [x] **나가기**: 상세 정보 -> 나가기 -> 비공개 화면 전환.

---

---

## 📋 Phase 3.7: 면접 준비 페이지 구현 (Mock Data)

### 개요
화상 면접 세션에 진입하기 전, 질문을 선택하고 면접을 준비하는 페이지를 구현합니다.

### 🎯 목표
- 질문 선택 UI (탭, 체크박스)
- 면접 세션 생성 및 화상 면접 페이지로의 이동
- Mock 데이터를 통한 독립적인 기능 동작

### 3.7.1 서비스 구현
- [ ] `interviewService.ts` 생성
- [ ] 질문 목록 Mock 데이터 제공 (`getQuestions`)
- [ ] 세션 생성 Mock API 구현 (`createSession`)

### 3.7.2 UI 구현
- [ ] `InterviewPrepPage` 컴포넌트 생성
- [ ] 카테고리별 질문 탭 구현
- [ ] 질문 선택 및 요약 UI 구현

### 3.7.3 라우팅 구현
- [x] `App.tsx`에 `interview-prep` 라우트 추가
- [x] 그룹 상세 -> 면접 준비 -> 면접실 이동 플로우 연결

### 3.7.4 구현 완료 보고서 ✅

#### ✅ 목표 달성
- `interviewService`에 인터뷰 질문 및 세션 생성 Mock 로직 구현.
- `InterviewPrepPage`에서 카테고리별 질문 선택 및 세션 시작 기능 구현.
- 그룹 상세 -> 준비 페이지 -> 화상 면접실로 이어지는 라우팅 플로우 완성.

#### 📁 주요 변경 사항
- **Service**: Mock 질문 데이터 제공 (`indepth` 등).
- **UI**: 탭 기반의 질문 선택 UI 및 선택 현황 요약 패널.

#### 🔍 검증 결과
- [x] **질문 로딩**: Mock 데이터가 정상적으로 탭에 렌더링됨.
- [x] **선택 및 시작**: 질문 선택 후 세션 시작 시 화상 면접 페이지로 이동.

---

## 🎥 Phase 3.8: WebRTC 화상 면접 기능 구현 (Mock Signaling)

### 개요
백엔드 시그널링 서버 없이 프론트엔드에서 화상 면접 기능을 테스트하기 위해 **Mock Signaling(가짜 신호 처리)** 방식을 도입합니다.
2명의 사용자가 접속했다고 가정하고, 로컬 비디오 스트림과 가짜 원격 스트림을 화면에 표시합니다.

### 🎯 목표
- `webrtcService` 구현 (Mock Signaling 포함)
- `WebRTCContext` 전역 상태 관리
- `InterviewRoomPage`에 실제 비디오 스트림 연동

### 3.8.1 서비스 구현 (Mock Signaling)
- [ ] `src/services/webrtcService.ts` 생성
- [ ] `WebRTCService` 클래스 구조 설계
- [ ] Mock 이벤트 구현 (`user-joined`, `offer`, `answer` 시뮬레이션)
- [ ] `RTCPeerConnection` 및 `MediaStream` 관리 로직 추가

### 3.8.2 Context 구현
- [ ] `src/app/contexts/WebRTCContext.tsx` 생성
- [ ] 로컬/원격 스트림 상태 관리
- [ ] 오디오/비디오 토글 기능 구현

### 3.8.3 UI 연동
- [ ] `InterviewRoomPage.tsx` 수정: Context 연결
- [ ] `VideoParticipant.tsx` 수정: `<video>` 태그에 스트림 바인딩
- [ ] 입장/퇴장 및 미디어 제어 버튼 연결

### 3.8.4 검증 계획
- [x] `/interview-room` 접속 시 카메라 권한 요청 확인
- [x] 로컬 비디오 화면 출력 확인
- [x] Mock 상대방 입장 시 2번째 비디오 화면 출력 확인

### 3.8.5 구현 완료 보고서 ✅

#### ✅ 목표 달성
- `WebRTCService`를 생성하여 BroadcastChannel API를 이용한 Mock Signaling을 구현했습니다.
- `WebRTCContext`를 통해 로컬/원격 미디어 스트림을 전역 상태로 관리합니다.
- `InterviewRoomPage` 및 `VideoParticipant` 컴포넌트에서 비디오 스트림을 렌더링하고, 마이크/카메라 제어 기능을 연결했습니다.

#### 📁 주요 변경 사항
- **Service**: `src/services/webrtcService.ts` (Mock Signaling 구현).
- **Context**: `src/app/contexts/WebRTCContext.tsx` (스트림 관리).
- **UI**: `InterviewRoomPage`에서 유저 ID 기반 스트림 매핑 로직 구현 (비동기 멤버 로딩 처리 완료).

#### 🔍 검증 결과
- [x] **로컬 화면**: 카메라 권한 허용 후 본인 화면 정상 출력.
- [x] **원격 화면**: 브라우저 탭 간 Mock Signaling을 통해 상대방 화면 정상 출력.
- [x] **제어**: 음소거/비디오 끄기 버튼 동작 확인.

---

## 💬 Phase 3.9: 화상 면접 채팅 동기화 구현 (Mock)

### 개요
화상 면접 중 사용자 간 실시간 채팅을 위해 `BroadcastChannel`을 활용한 Mock Messaging 시스템을 구축했습니다.
비디오 스트림과 별개로 텍스트 메시지를 주고받을 수 있으며, 추후 WebSocket 도입 시 쉽게 전환 가능한 구조로 설계되었습니다.

### 🎯 목표
- `chat-message` 시그널링 타입 추가
- `WebRTCContext`에 채팅 상태(`messages`) 및 전송 함수(`sendMessage`) 추가
- `InterviewChat` 컴포넌트와 Context 연동 (Mock 데이터 제거)

### 3.9.1 서비스 확장
- [x] `webrtcService.ts`: `chat-message` 이벤트 핸들러 및 전송 로직 구현
- [x] `user-joined` 시 시스템 메시지 처리

### 3.9.2 Context 확장
- [x] `messages` 배열 상태 관리
- [x] `sendMessage` 함수 구현 (내 메시지 즉시 추가 + 상대방 전송)
- [x] 방 퇴장 시 메시지 초기화 로직

### 3.9.3 UI 연동
- [x] `InterviewChat.tsx`: 로컬 State 제거하고 `useWebRTC` 훅 사용
- [x] 메시지 수신 시 자동 스크롤 처리

### 3.9.4 구현 완료 보고서 ✅

#### ✅ 목표 달성
- 별도의 백엔드 소켓 연결 없이 `BroadcastChannel`만으로 탭 간 채팅 동기화를 구현했습니다.
- 시스템 메시지(입장 알림)와 사용자 메시지를 구분하여 처리했습니다.

#### 📁 주요 변경 사항
- **Service**: `src/services/webrtcService.ts` (`chat-message` 타입 추가).
- **Context**: `src/app/contexts/WebRTCContext.tsx` (채팅 로직 통합).
- **UI**: `src/app/components/InterviewChat.tsx` (실시간 데이터 바인딩).

#### 🔍 검증 결과
- [x] **메시지 동기화**: A탭에서 입력한 메시지가 B탭에 즉시 표시됨.
- [x] **전송자 표시**: 보낸 사람 이름("나" vs 상대방 이름)이 구분되어 표시됨.
- [x] **시스템 메시지**: "면접 세션이 시작되었습니다" 메시지 정상 출력.

---

## 🧪 Phase 4: 테스트 (1시간)

### 4.1 백엔드 서버 실행 확인

#### 체크포인트
- [ ] 백엔드 서버 실행 중 확인 (`http://localhost:8080`)
- [ ] Swagger UI 접속 확인 (있는 경우)
- [ ] CORS 설정 요청 완료 (백엔드 팀)

---

### 4.2 프론트엔드 개발 서버 실행

```bash
cd fe
npm run dev
```

#### 체크포인트
- [ ] 개발 서버 정상 실행 (`http://localhost:5173`)
- [ ] 빌드 에러 없음
- [ ] 콘솔 에러 없음

---

### 4.3 회원가입 테스트

#### 테스트 시나리오
1. 회원가입 페이지 이동
2. 이메일, 닉네임, 비밀번호 입력
3. "가입하기" 버튼 클릭
4. 성공 메시지 확인
5. 자동 로그인 확인

#### 체크포인트
- [ ] 회원가입 성공
- [ ] 자동 로그인 동작
- [ ] 헤더에 사용자 이름 표시
- [ ] 에러 처리 동작 확인 (중복 이메일 등)

---

### 4.4 로그인 테스트

#### 테스트 시나리오
1. 로그아웃 후 다시 로그인 다이얼로그 열기
2. 이메일, 비밀번호 입력
3. "로그인" 버튼 클릭
4. 로그인 성공 확인

#### 체크포인트
- [ ] 로그인 성공
- [ ] 세션 쿠키 생성 확인 (개발자 도구 > Application > Cookies)
- [ ] 헤더에 사용자 이름 표시
- [ ] 페이지 새로고침 시에도 로그인 유지

---

### 4.5 로그아웃 테스트

#### 테스트 시나리오
1. 로그인 상태에서 "로그아웃" 버튼 클릭
2. 로그아웃 확인

#### 체크포인트
- [ ] 로그아웃 성공
- [ ] 세션 쿠키 삭제 확인
- [ ] 헤더 UI 변경 (로그인 버튼 표시)
- [ ] 홈 페이지로 이동

---

### 4.6 그룹 생성 테스트

#### 테스트 시나리오
1. 로그인 상태에서 스터디 로비 페이지 이동
2. "그룹 생성" 버튼 클릭
3. 그룹 정보 입력
4. "생성하기" 버튼 클릭
5. 성공 메시지 확인

#### 체크포인트
- [ ] 그룹 생성 성공
- [ ] 백엔드 DB에 그룹 저장 확인
- [ ] 에러 처리 동작 확인

---

### 4.7 세션 유지 테스트

#### 테스트 시나리오
1. 로그인 후 페이지 새로고침
2. 로그인 상태 유지 확인

#### 체크포인트
- [ ] 새로고침 후에도 로그인 유지
- [ ] `/api/auth/me` 자동 호출 확인
- [ ] 사용자 정보 표시 확인

- [ ] 사용자 정보 표시 확인

---

### 4.8 UX/UI 개선 (Toast 알림 도입)

#### 개요
기존의 `alert()` 경고창은 사용자 경험을 저해하므로, `sonner` 라이브러리를 활용한 모던한 Toast 알림으로 전면 교체합니다.

#### 🎯 목표
- `sonner`의 `<Toaster />` 컴포넌트 전역 설정
- 인증(로그인, 회원가입) 및 그룹 생성 등 주요 액션의 피드백을 Toast로 변경

#### 작업 계획
- [ ] `App.tsx`: `<Toaster />` 배치
- [ ] `AuthContext.tsx`: 에러 메시지 처리 방식 변경 (`alert` -> `toast.error`)
- [ ] `CreateGroupDialog.tsx`: 완료/실패 메시지 변경 (`alert` -> `toast`)

- [x] `CreateGroupDialog.tsx`: 완료/실패 메시지 변경 (`alert` -> `toast`)

---

### 4.9 로딩 상태 개선 (Skeleton UI & Spinner)

#### 개요
데이터 로딩 중 빈 화면이나 단순 텍스트 대신, 스켈레톤 UI와 스피너를 제공하여 인지된 성능을 향상시키고 시각적 완성도를 높입니다.

#### 🎯 목표
- 범용 `LoadingSpinner` 컴포넌트 구현
- 데이터 로딩 시 깜빡임 방지를 위한 `Skeleton` UI 적용
- `react-spinners` 등 라이브러리 활용 (또는 `lucide-react` 아이콘 애니메이션)

#### 작업 계획
- [ ] `src/app/components/ui/loading-spinner.tsx`: 스피너 컴포넌트 생성
- [ ] `src/app/components/ui/skeleton.tsx`: 스켈레톤 기본 컴포넌트 생성 (Tailwind `animate-pulse` 활용)
- [x] `src/app/components/ui/skeleton.tsx`: 스켈레톤 기본 컴포넌트 생성 (Tailwind `animate-pulse` 활용)
- [x] `LobbyPage.tsx`: 그룹 목록 로딩 시 스켈레톤 적용
- [x] `ReportGeneratingPage.tsx`: 리포트 생성 중 스피너/프로그레스 UI 개선

---

### 4.10 전역 에러 처리 (Error Boundary)

#### 개요
런타임 에러 발생 시 앱이 크래시되어 빈 화면이 뜨는 것을 방지하고, 사용자에게 친절한 에러 화면과 복구 옵션(새로고침, 홈으로 이동)을 제공합니다.

#### 🎯 목표
- `react-error-boundary` 라이브러리 도입
- 전역 `GlobalErrorFallback` 컴포넌트 구현
- `App.tsx` 최상위 및 주요 섹션에 `ErrorBoundary` 적용

#### 작업 계획
- [x] `react-error-boundary` 설치
- [x] `src/app/components/GlobalErrorFallback.tsx`: 에러 발생 시 보여줄 UI 구현
- [x] `App.tsx`: `<ErrorBoundary>`로 앱 감싸기
- [x] 테스트: 고의로 에러를 발생시키는 버튼으로 동작 확인 (완료 후 삭제됨)

---

### 4.11 반응형 레이아웃 개선 (Phase 4.4 연계)

#### 개요
모바일 및 태블릿 환경에서도 최적의 사용자 경험을 제공하기 위해 반응형 디자인을 강화합니다.

#### 🎯 목표
- Tailwind CSS의 breakpoint(`sm`, `md`, `lg`, `xl`)를 활용한 레이아웃 조정
- 모바일 전용 햄버거 메뉴 구현
- 터치 친화적 UI 요소 적용

#### 작업 계획
- [ ] `Sidebar`: 모바일에서 Drawer 형태로 변경
- [ ] `LobbyPage`: 그룹 카드 그리드 레이아웃 조정 (1열/2열/3열)
- [ ] `InterviewRoomPage`: 비디오 그리드 반응형 처리

---

## ⚪ Phase 5: 최적화 및 안정성 강화

### 5.1 성능 최적화 (Performance)

#### 개요
초기 로딩 속도를 개선하고 불필요한 리렌더링을 방지하여 앱의 반응성을 극대화합니다.

#### 작업 계획
- [ ] **Code Splitting**: 페이지별 동적 `import` 적용 (`React.lazy`, `Suspense`)
- [ ] **이미지 최적화**: WebP 포맷 사용 및 지연 로딩 (`loading="lazy"`)
- [ ] **Render Optimization**: `React.memo`, `useMemo`, `useCallback` 적재적소 활용

### 5.2 테스트 코드 도입 (Testing)

#### 개요
주요 비즈니스 로직과 UI 컴포넌트의 신뢰성을 보장하기 위해 테스트 코드를 작성합니다.

#### 작업 계획
- [ ] `Vitest` 및 `React Testing Library` 설정
- [ ] 유틸리티 함수(날짜 변환 등) 단위 테스트
- [ ] 핵심 컴포넌트(`AuthContext`, `GroupDialog`) 렌더링 테스트

## 🚨 알려진 이슈 및 해결 방법

### Issue 1: CORS 에러 발생

**증상**:
```
Access to XMLHttpRequest at 'http://localhost:8080/api/auth/login' 
from origin 'http://localhost:5173' has been blocked by CORS policy
```

**해결 방법**:
백엔드 팀에게 CORS 설정 요청:
```java
@CrossOrigin(origins = "http://localhost:5173", allowCredentials = "true")
```

---

### Issue 2: 세션 쿠키가 설정되지 않음

**증상**:
- 로그인은 성공하는데 새로고침하면 로그아웃됨

**원인**:
- `withCredentials: true` 설정 누락

**해결 방법**:
`src/lib/api.ts`에서 확인:
```typescript
withCredentials: true,  // 이게 있는지 확인!
```

---

### Issue 3: API Base URL 오류

**증상**:
```
Network Error
```

**해결 방법**:
1. `.env.local`의 `VITE_API_BASE_URL` 확인
2. 백엔드 서버가 실행 중인지 확인
3. 포트 번호 확인 (8080? 8000?)

---

## 📝 체크리스트 요약

### Phase 1: 기반 설정
- [ ] `.env.local` 파일 생성
- [ ] `src/env.d.ts` 파일 생성
- [ ] `src/types/api.ts` 파일 생성
- [ ] axios 설치
- [ ] `src/lib/api.ts` 파일 생성

### Phase 2: 인증 시스템
- [ ] `src/services/authService.ts` 파일 생성
- [ ] `src/app/contexts/AuthContext.tsx` 파일 생성
- [ ] `App.tsx` 수정 (AuthProvider 추가)
- [ ] `LoginDialog.tsx` 수정
- [ ] `SignupPage.tsx` 수정
- [ ] `Header.tsx` 수정
- [ ] 다른 페이지 컴포넌트들 prop 제거

### Phase 3: 그룹 생성
- [ ] `src/services/groupService.ts` 파일 생성
- [ ] `CreateGroupDialog.tsx` 수정

### 테스트
- [ ] 백엔드 서버 실행 확인
- [ ] CORS 설정 확인
- [ ] 회원가입 테스트
- [ ] 로그인 테스트
- [ ] 로그아웃 테스트
- [ ] 그룹 생성 테스트
- [ ] 세션 유지 테스트

---

## 📚 참고 자료

1. **상세 구현 가이드**: `fe작업계획서/상세_구현_가이드.md`
2. **백엔드 API 문서**: Swagger UI (백엔드 팀에게 문의)
3. **백엔드 진행 상황**: `백엔드_진행상황_리포트.md`

---

## 🎯 예상 결과

### 작업 완료 후 가능한 기능
1. ✅ 회원가입
2. ✅ 로그인 (세션 기반)
3. ✅ 로그아웃
4. ✅ 페이지 새로고침 시 로그인 유지
5. ✅ 헤더에 사용자 이름 표시
6. ✅ 그룹 생성

### 다음 단계
- Mock API로 그룹 목록/상세 조회 개발
- 백엔드 그룹 조회 API 완성 후 연동

---

**작성일**: 2026-01-28  
**예상 완료일**: 작업 시작 후 1일  
**담당**: 프론트엔드 팀
