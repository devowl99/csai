# 1단계: 빌드 (Node.js)
FROM node:18-alpine as build-stage
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# React 빌드 명령어 실행
RUN npm run build

# 2단계: 실행 (Nginx)
FROM nginx:stable-alpine
# Vite 기반 React라면 dist, CRA 기반이라면 build 폴더를 복사합니다.
# 최근 트렌드인 Vite를 기준으로 dist를 사용하겠습니다.
COPY --from=build-stage /app/dist /usr/share/nginx/html

# SPA 라우팅을 위한 Nginx 설정 파일 주입 (아래 2번에서 설명)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]