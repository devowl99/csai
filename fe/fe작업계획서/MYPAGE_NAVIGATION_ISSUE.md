# 마이페이지 그룹 보기 네비게이션 문제 분석

## 문제 상황
마이페이지에서 '그룹 보기' 버튼을 클릭하면, 해당 그룹의 상세 페이지(`groups/:id`)로 이동해야 하지만, 실제로는 그룹 목록 페이지(`/lobby`)로 이동하는 현상이 발생하고 있습니다.

## 원인 분석
`fe/src/app/components/MyPage.tsx` 파일 내의 `handleGroupClick` 함수에서 두 번의 네비게이션 요청이 충돌하고 있기 때문입니다.

### 코드 분석

**1. `MyPage.tsx`**
```typescript
const handleGroupClick = (groupId: string) => {
  setSelectedGroupId(groupId); // [동작 1] 상세 페이지 이동 로직
  navigateTo("group");         // [동작 2] 목록 페이지 이동 로직
};
```

**2. `NavigationContext.tsx` 동작 방식**

*   **[동작 1] `setSelectedGroupId(id)`**:
    *   내부적으로 `navigate(/groups/${id})`를 호출하여 **상세 페이지**로 올바르게 이동을 시도합니다.
*   **[동작 2] `navigateTo("group")`**:
    *   `switch` 문에서 `case "group":`은 `navigate("/lobby")`로 매핑되어 있어 **목록 페이지(로비)**로 이동합니다.

### 결론
[동작 1]이 실행된 직후 [동작 2]가 실행되면서, **상세 페이지로의 이동이 취소되고 목록 페이지로 덮어씌워져서 이동**하게 됩니다.

## 해결 방안
`MyPage.tsx` 파일에서 불필요한 `navigateTo("group")` 호출을 삭제해야 합니다.

```typescript
// 수정 전
const handleGroupClick = (groupId: string) => {
  setSelectedGroupId(groupId);
  navigateTo("group"); // 삭제 필요
};

// 수정 후
const handleGroupClick = (groupId: string) => {
  setSelectedGroupId(groupId);
};
```
이렇게 수정하면 `setSelectedGroupId`만 실행되어 정상적으로 그룹 상세 페이지로 이동하게 됩니다.
