# Stage 1: Build the React application
FROM node:20-alpine AS builder

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json package-lock.json ./

# Install dependencies (ci ensures exact versions from lock file)
RUN npm ci

# Copy source code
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

# Expose port 80
EXPOSE 80

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]