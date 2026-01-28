package com.ssafy.a405.backend.service.ai;

import com.ssafy.a405.backend.dto.request.ai.AITopicGenerateRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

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
                .bodyToMono(Void.class);
    }
}
