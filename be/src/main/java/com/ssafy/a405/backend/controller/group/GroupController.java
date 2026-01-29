package com.ssafy.a405.backend.controller.group;

import com.ssafy.a405.backend.dto.request.group.CreateGroupRequest;
import com.ssafy.a405.backend.dto.response.group.GroupPageResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.group.GroupService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/groups")
public class GroupController {
    private final GroupService groupService;
    private final UserRepository userRepository;

    @PostMapping
    public ResponseEntity<CreateGroupResponse> createGroup(
            @Valid @RequestBody CreateGroupRequest request,
            HttpSession session) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = auth.getName(); // 보통 username/email

        Long userId = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."))
                .getId();

        Long groupId = groupService.createGroup(request, userId);
        return ResponseEntity.ok(CreateGroupResponse.of(groupId));
    }

    @GetMapping("/{groupId}")
    public ResponseEntity<GroupPageResponse> getGroupDetail(
            @PathVariable Long groupId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = auth.getName();

        Long userId = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."))
                .getId();

        return ResponseEntity.ok(groupService.getGroupPage(groupId, userId));
    }

    @DeleteMapping("/{groupId}")
    public ResponseEntity<Void> deleteGroup(@PathVariable Long groupId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = auth.getName();

        Long userId = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."))
                .getId();

        groupService.deleteGroup(groupId, userId);
        return ResponseEntity.ok().build();
    }

    @Getter
    @AllArgsConstructor(staticName = "of")
    public static class CreateGroupResponse {
        private Long groupId;
    }
}
