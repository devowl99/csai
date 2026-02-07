package com.ssafy.a405.backend.controller.ai;

import com.ssafy.a405.backend.domain.entity.AIQuestion;
import com.ssafy.a405.backend.domain.entity.User;
import com.ssafy.a405.backend.dto.response.ai.AIQuestionResponse;
import com.ssafy.a405.backend.dto.response.chat.SystemMessage;
import com.ssafy.a405.backend.dto.response.session.ActiveSessionResponse;
import com.ssafy.a405.backend.repository.UserRepository;
import com.ssafy.a405.backend.service.ai.AIQuestionService;
import com.ssafy.a405.backend.service.session.SessionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/groups/{groupId}/questions")
@Tag(name = "AI", description = "AI 질문 생성 API")
public class AIQuestionController {

    private final AIQuestionService aiQuestionService;
    private final SessionService sessionService;
    private final SimpMessagingTemplate messagingTemplate;
    private final UserRepository userRepository;


    // AI 질문 생성 요청
    @PostMapping
    @Operation(
            summary = "AI 질문 생성 요청",
            description = "그룹이 선택한 직무 및 직무 역량을 기반으로 AI 질문 생성을 비동기로 요청합니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "202", description = "AI 질문 생성 요청 성공"),
            @ApiResponse(responseCode = "404", description = "존재하지 않는 그룹"),
            @ApiResponse(responseCode = "500", description = "서버 내부 오류")
    })
    public ResponseEntity<Void> generateQuestions(@PathVariable Long groupId) {
        aiQuestionService.generateQuestions(groupId);
        return ResponseEntity.accepted().build(); // 202
    }


    // 그룹 질문 1개 꺼내주기
    @PostMapping("/consume")
    @Operation(
            summary = "그룹 질문 1개 소비",
            description = "그룹에 속한 질문 중 아직 사용되지 않은 질문 하나를 랜덤으로 선택하여 반환하고 사용 처리합니다."
    )
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "질문 소비 성공"),
            @ApiResponse(responseCode = "409", description = "사용 가능한 질문이 없음")
    })
    public ResponseEntity<?> consumeQuestion(
            @PathVariable Long groupId
    ) {
        Optional<AIQuestion> result =
                aiQuestionService.getRandomUnreadQuestion(groupId);

        if (result.isEmpty()) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "사용 가능한 질문이 없습니다."));
        }

        AIQuestion question = result.get();
        AIQuestionResponse response = AIQuestionResponse.from(question);

        // ✅ 활성 세션이 있으면 STOMP로 브로드캐스트
        try {
            User currentUser = getCurrentUser();
            ActiveSessionResponse activeSession = sessionService.getActiveSession(groupId, currentUser.getId());
            
            if (activeSession != null) {
                SystemMessage questionUpdateMessage = SystemMessage.questionUpdate(
                    activeSession.getSessionId(),
                    currentUser.getId(),
                    question.getQuestion()
                );
                messagingTemplate.convertAndSend("/topic/room/" + activeSession.getSessionId(), questionUpdateMessage);
            }
        } catch (Exception e) {
            // STOMP 브로드캐스트 실패해도 API 응답은 정상 반환
            // 로그만 남기고 계속 진행
        }

        return ResponseEntity.ok(response);
    }

    // 현재 유저 가져오기
    private User getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null || !authentication.isAuthenticated()) {
            throw new IllegalStateException("인증되지 않은 사용자입니다.");
        }

        String email = authentication.getName();

        return userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));
    }
}
