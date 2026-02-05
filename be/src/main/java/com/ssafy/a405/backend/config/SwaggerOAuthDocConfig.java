package com.ssafy.a405.backend.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class SwaggerOAuthDocConfig {

    @Bean
    public OpenAPI openAPI() {
        OpenAPI openAPI = new OpenAPI();

        openAPI.path("/oauth2/authorization/kakao",
                new PathItem().get(
                        new Operation()
                                .summary("카카오 로그인 시작")
                                .description(
                                        "카카오 OAuth 로그인을 시작합니다.\n\n" +
                                                "이 엔드포인트를 호출하면 카카오 로그인 페이지로 리다이렉트됩니다.\n" +
                                                "성공 시 서버 세션이 생성되며, 이후 /api/auth/me API로 로그인 상태를 확인할 수 있습니다."
                                )
                                .addTagsItem("OAuth (카카오 로그인)")
                                .responses(new ApiResponses()
                                        .addApiResponse("302",
                                                new ApiResponse()
                                                        .description("카카오 로그인 페이지로 리다이렉트")
                                                        .content(new Content().addMediaType(
                                                                "text/html", new MediaType()
                                                        ))
                                        )
                                )
                )
        );

        return openAPI;
    }
}
