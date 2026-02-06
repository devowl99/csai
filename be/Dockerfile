# --- 빌드 스테이지 ---
FROM gradle:8-jdk17 AS build
WORKDIR /app

# 1. 빌드 설정 파일들만 먼저 복사
COPY build.gradle settings.gradle ./
# 2. (선택사항) 의존성만 미리 내려받기 (Main Class 체크를 피하기 위해 build 대신 dependencies 실행)
RUN gradle dependencies --no-daemon || return 0

# 3. 전체 소스 코드 복사
COPY . .

# 4. 권한 부여 (가장 중요 ⭐)
# gradlew 파일에 실행 권한을 명시적으로 부여합니다.
RUN chmod +x gradlew

# 5. 실제 빌드 진행
RUN ./gradlew clean build -x test

# --- 실행 스테이지 ---
FROM eclipse-temurin:17-jre
WORKDIR /app

# 빌드 스테이지에서 생성된 jar 파일만 가져오기
COPY --from=build /app/build/libs/*.jar app.jar

#ENV SPRING_APPLICATION_JSON='{"server.forward-headers-strategy":"native"}'

EXPOSE 8080
ENTRYPOINT ["java", "-Duser.timezone=Asia/Seoul", "-jar", "app.jar"]