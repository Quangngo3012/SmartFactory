# syntax=docker/dockerfile:1
# SmartFactory — một image gồm cả giao diện (React đã build) và máy chủ API (Node.js / Express).
# Dùng cho Dokploy: Build Type = Dockerfile, Docker File = Dockerfile, Docker Context Path = . (gốc repo).
# CSDL SQL Server chạy ở service riêng — xem DATN/TRIEN-KHAI-DOKPLOY.md.

# ---- 1. Build giao diện ----
FROM node:24-alpine AS giao-dien
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Không đặt VITE_API_URL → giao diện gọi API cùng nguồn (/api/...) do chính backend phục vụ
RUN npm run build

# ---- 2. Thư viện chạy backend (không cài devDependencies) ----
FROM node:24-alpine AS thu-vien
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

# ---- 3. Image chạy ----
FROM node:24-alpine
# tzdata: giờ Việt Nam cho log và cho các phép tính ngày của ứng dụng
RUN apk add --no-cache tzdata
ENV NODE_ENV=production \
    TZ=Asia/Ho_Chi_Minh \
    PORT=5002 \
    TRUST_PROXY=1 \
    THU_MUC_GIAO_DIEN=/app/public \
    THU_MUC_SQL=/app/sql
WORKDIR /app
COPY --from=thu-vien /app/node_modules ./node_modules
COPY backend/ ./
COPY DATN/sql/schema.sql DATN/sql/bom_mrp.sql DATN/sql/sample_data.sql ./sql/
COPY --from=giao-dien /src/dist ./public
RUN mkdir -p logs && chown -R node:node logs
USER node
EXPOSE 5002
# /api/health trả 200 khi máy chủ chạy VÀ CSDL trả lời; lần đầu khởi tạo CSDL có thể mất 1–2 phút
HEALTHCHECK --interval=30s --timeout=5s --start-period=180s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||5002)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "scripts/khoi-dong-docker.js"]
