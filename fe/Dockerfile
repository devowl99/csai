# 1단계: 빌드 (Node.js)
FROM node:18-alpine AS build-stage
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# 2단계: 실행 (Nginx)
FROM nginx:stable-alpine

# 위에서 만든 nginx.conf를 Nginx 기본 설정 위치에 덮어씌웁니다.
COPY nginx.conf /etc/nginx/conf.d/default.conf

# 빌드 결과물을 복사합니다 (Vite 기준 dist, CRA 기준 build)
COPY --from=build-stage /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]