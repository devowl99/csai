package com.ssafy.a405.backend.service.ai;

import com.ssafy.a405.backend.dto.request.ai.AIQuestionGenerateRequest;
import com.ssafy.a405.backend.dto.request.ai.AITopicGenerateRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

@Slf4j
@Component
@RequiredArgsConstructor
public class AIServerClient {

    private final WebClient webClient;

    @Value("${ai.server.internal-token:}")
    private String internalToken;

    @Value("${ai.server.topic-endpoint:/ai/topics/generate}")
    private String topicEndpoint;

    public Mono<Void> requestTopicGeneration(AITopicGenerateRequest request) {
        return webClient.post()
                .uri(topicEndpoint)
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Internal-Token", internalToken) // FastAPI에서 검증하도록 권장
                .bodyValue(request)
                .retrieve()
                .onStatus(
                        status -> status.is4xxClientError() || status.is5xxServerError(),
                        response -> response.bodyToMono(String.class)
                                .flatMap(body ->
                                        Mono.error(new IllegalStateException(
                                                "AI Topic request failed: " + body
                                        ))
                                )
                )
                .bodyToMono(Void.class);
    }

    @Value("${ai.server.question-endpoint:/ai/questions/generate}")
    private String questionEndpoint;

    public Mono<Void> requestQuestionGeneration(AIQuestionGenerateRequest request) {
        return webClient.post()
                .uri(questionEndpoint)
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Internal-Token", internalToken) // FastAPI에서 검증하도록 권장
                .bodyValue(request)
                .retrieve()
                .onStatus(
                        status -> status.is4xxClientError() || status.is5xxServerError(),
                        response -> response.bodyToMono(String.class)
                                .flatMap(body ->
                                        Mono.error(new IllegalStateException(
                                                "AI Question request failed: " + body
                                        ))
                                )
                )
                .bodyToMono(Void.class)
                .doOnSuccess(v -> log.info("AI 서버로의 HTTP 요청 발송 성공: requestId={}", request.requestId()))       
                .doOnError(e -> log.error("AI 서버 요청 중 비동기 에러 발생: {}", e.getMessage()));     // 로그 추가
    }
}
