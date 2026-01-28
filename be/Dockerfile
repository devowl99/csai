# --- 빌드 스테이지 ---
FROM gradle:8-jdk17 AS build
WORKDIR /app

# Gradle 캐시를 활용하기 위해 설정 파일만 먼저 복사
COPY build.gradle settings.gradle ./
RUN gradle build -x test --stacktrace || return 0

# 나머지 소스 복사 및 빌드
COPY . .
RUN ./gradlew clean build -x test

# --- 실행 스테이지 ---
FROM eclipse-temurin:17-jre
WORKDIR /app

# 빌드 스테이지에서 생성된 jar 파일만 가져오기
COPY --from=build /app/build/libs/*.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-Duser.timezone=Asia/Seoul", "-jar", "app.jar"]