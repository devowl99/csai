# 백엔드 수정 필요: 그룹 참여/탈퇴 API

> **작성일**: 2026-01-30  
> **우선순위**: 🔴 높음  
> **프론트엔드 준비 상태**: ✅ 완료

---

## 📋 요약

프론트엔드의 `groupService.ts`에 그룹 참여/탈퇴 기능이 구현되어 있으나, 백엔드에 해당 API가 없어 기능이 작동하지 않습니다.

---

## ❌ 누락된 API

### 1. 그룹 참여 API

**엔드포인트**: `POST /api/groups/{groupId}/join`

**기능**: 사용자가 스터디 그룹에 참여 신청

**요청**:
```http
POST /api/groups/1/join
Authorization: Session (JSESSIONID 쿠키)
```

**응답**:
```json
// 성공 (200 OK)
{
  "success": true,
  "message": "그룹에 참여하였습니다."
}

// 실패 예시
// 403 Forbidden - 그룹이 가득 참
// 404 Not Found - 그룹이 존재하지 않음
// 409 Conflict - 이미 참여 중
```

---

### 2. 그룹 탈퇴 API

**엔드포인트**: `POST /api/groups/{groupId}/leave`

**기능**: 사용자가 스터디 그룹에서 탈퇴

**요청**:
```http
POST /api/groups/1/leave
Authorization: Session (JSESSIONID 쿠키)
```

**응답**:
```json
// 성공 (200 OK)
{
  "success": true,
  "message": "그룹에서 나갔습니다."
}

// 실패 예시
// 403 Forbidden - 리더는 탈퇴 불가 (그룹 삭제 사용)
// 404 Not Found - 그룹이 존재하지 않음
// 400 Bad Request - 그룹 멤버가 아님
```

---

## 💻 프론트엔드 구현 현황

### groupService.ts (이미 구현됨)

```typescript
// 그룹 참여 (92-105줄)
async joinGroup(groupId: string): Promise<void> {
    if (config.features.useMockData) {
        return new Promise((resolve) => {
            setTimeout(() => resolve(), 500);
        });
    }
    return apiPost<void>(`/api/groups/${groupId}/join`);
}

// 그룹 탈퇴 (232-246줄)
async leaveGroup(groupId: string): Promise<void> {
    if (config.features.useMockData) {
        return new Promise((resolve) => {
            setTimeout(() => resolve(), 500);
        });
    }
    return apiPost<void>(`/api/groups/${groupId}/leave`);
}
```

### GroupDetailPage.tsx (UI 구현됨)

```typescript
// 그룹 참여 핸들러 (92-105줄)
const handleJoinGroup = async () => {
    if (!group) return;
    if (confirm(`'${group.title}' 그룹에 참여하시겠습니까?`)) {
        setIsLoading(true);
        try {
            await groupService.joinGroup(group.id);
            await loadGroupDetail();
            alert("그룹에 참여하였습니다.");
        } catch (error) {
            alert("그룹 참여에 실패했습니다: " + (error as Error).message);
            setIsLoading(false);
        }
    }
};

// 그룹 탈퇴 핸들러 (107-120줄)
const handleLeaveGroup = async () => {
    if (!group) return;
    if (confirm("정말로 이 그룹을 나가시겠습니까?")) {
        setIsLoading(true);
        try {
            await groupService.leaveGroup(group.id);
            await loadGroupDetail();
            alert("그룹에서 나갔습니다.");
        } catch (error) {
            alert("그룹 나가기에 실패했습니다.");
            setIsLoading(false);
        }
    }
};
```

**UI 위치**:
- 비멤버 화면: "그룹 참여하기" 버튼 (170-177줄)
- 멤버 화면: "그룹 나가기" 버튼 (337-345줄)

---

## 🔧 백엔드 구현 가이드

### 파일: `GroupController.java`

**위치**: `be/src/main/java/com/ssafy/a405/backend/controller/group/GroupController.java`

**추가할 메서드**:

```java
@PostMapping("/{groupId}/join")
@Operation(summary = "그룹 참여", description = "사용자가 스터디 그룹에 참여합니다.")
@ApiResponses(value = {
    @ApiResponse(responseCode = "200", description = "참여 성공"),
    @ApiResponse(responseCode = "403", description = "그룹이 가득 참"),
    @ApiResponse(responseCode = "404", description = "그룹을 찾을 수 없음"),
    @ApiResponse(responseCode = "409", description = "이미 참여 중")
})
public ResponseEntity<Void> joinGroup(@PathVariable Long groupId) {
    Authentication auth = SecurityContextHolder.getContext().getAuthentication();
    String email = auth.getName();
    
    Long userId = userRepository.findByEmailAndDeletedAtIsNull(email)
        .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."))
        .getId();
    
    groupService.joinGroup(groupId, userId);
    return ResponseEntity.ok().build();
}

@PostMapping("/{groupId}/leave")
@Operation(summary = "그룹 탈퇴", description = "사용자가 스터디 그룹에서 탈퇴합니다. 리더는 탈퇴 불가.")
@ApiResponses(value = {
    @ApiResponse(responseCode = "200", description = "탈퇴 성공"),
    @ApiResponse(responseCode = "403", description = "리더는 탈퇴 불가 (그룹 삭제 사용)"),
    @ApiResponse(responseCode = "404", description = "그룹을 찾을 수 없음"),
    @ApiResponse(responseCode = "400", description = "그룹 멤버가 아님")
})
public ResponseEntity<Void> leaveGroup(@PathVariable Long groupId) {
    Authentication auth = SecurityContextHolder.getContext().getAuthentication();
    String email = auth.getName();
    
    Long userId = userRepository.findByEmailAndDeletedAtIsNull(email)
        .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."))
        .getId();
    
    groupService.leaveGroup(groupId, userId);
    return ResponseEntity.ok().build();
}
```

---

## 📊 비즈니스 로직 요구사항

### GroupService 추가 메서드

```java
public void joinGroup(Long groupId, Long userId) {
    // 1. 그룹 존재 여부 확인
    Group group = groupRepository.findByIdAndDeletedAtIsNull(groupId)
        .orElseThrow(() -> new IllegalArgumentException("그룹을 찾을 수 없습니다."));
    
    // 2. 이미 멤버인지 확인
    if (groupMemberRepository.existsByGroupIdAndUserId(groupId, userId)) {
        throw new IllegalStateException("이미 그룹에 참여 중입니다.");
    }
    
    // 3. 그룹 정원 확인
    long currentMemberCount = groupMemberRepository.countByGroupId(groupId);
    if (currentMemberCount >= group.getMaxMembers()) {
        throw new IllegalStateException("그룹이 가득 찼습니다.");
    }
    
    // 4. 멤버 추가
    GroupMember member = GroupMember.builder()
        .group(group)
        .userId(userId)
        .role(GroupMemberRole.MEMBER)
        .build();
    groupMemberRepository.save(member);
}

public void leaveGroup(Long groupId, Long userId) {
    // 1. 그룹 존재 여부 확인
    Group group = groupRepository.findByIdAndDeletedAtIsNull(groupId)
        .orElseThrow(() -> new IllegalArgumentException("그룹을 찾을 수 없습니다."));
    
    // 2. 멤버 확인
    GroupMember member = groupMemberRepository.findByGroupIdAndUserId(groupId, userId)
        .orElseThrow(() -> new IllegalArgumentException("그룹 멤버가 아닙니다."));
    
    // 3. 리더 체크 (리더는 탈퇴 불가)
    if (member.getRole() == GroupMemberRole.LEADER) {
        throw new IllegalStateException("그룹장은 탈퇴할 수 없습니다. 그룹을 삭제하세요.");
    }
    
    // 4. 멤버 제거
    groupMemberRepository.delete(member);
}
```

---

## 🔒 보안 고려사항

1. **인증 필수**: 두 API 모두 `@AuthenticationPrincipal` 또는 세션 기반 인증 필요
2. **권한 검증**: 
   - 참여: 그룹 정원 체크
   - 탈퇴: 리더 권한 체크
3. **중복 방지**: 이미 참여 중인 경우 에러 반환
4. **트랜잭션**: 멤버 추가/제거 시 트랜잭션 보장

---

## ✅ 테스트 시나리오

### 참여 API 테스트
- ✅ 정상 참여
- ✅ 이미 참여 중 (409)
- ✅ 정원 초과 (403)
- ✅ 존재하지 않는 그룹 (404)
- ✅ 비로그인 사용자 (401)

### 탈퇴 API 테스트
- ✅ 정상 탈퇴
- ✅ 리더 탈퇴 시도 (403)
- ✅ 멤버가 아닌데 탈퇴 시도 (400)
- ✅ 존재하지 않는 그룹 (404)
- ✅ 비로그인 사용자 (401)

---

## 📌 SecurityConfig 설정

현재 `SecurityConfig.java`에서 다음과 같이 설정:

```java
.requestMatchers(HttpMethod.GET, "/api/groups", "/api/groups/**")
    .permitAll() // 그룹 목록/상세 조회 허용
```

**추가 필요**:
```java
.requestMatchers(HttpMethod.POST, "/api/groups/*/join", "/api/groups/*/leave")
    .authenticated() // 참여/탈퇴는 인증 필요
```

또는 기본 정책(`anyRequest().authenticated()`)에 의해 자동으로 인증 필요

---

## 🎯 구현 완료 후 효과

1. **즉시 사용 가능**: 프론트엔드는 이미 준비되어 있어 백엔드 API만 추가하면 바로 작동
2. **UI 활성화**: GroupDetailPage의 "그룹 참여하기", "그룹 나가기" 버튼이 실제로 작동
3. **완전한 그룹 관리**: 생성 → 참여 → 활동 → 탈퇴 전체 플로우 완성

---

**작성자**: Frontend Team  
**검토 필요**: Backend Team  
**관련 파일**: 
- `fe/src/services/groupService.ts` (92-105, 232-246줄)
- `fe/src/app/components/GroupDetailPage.tsx` (92-120, 170-177, 337-345줄)
