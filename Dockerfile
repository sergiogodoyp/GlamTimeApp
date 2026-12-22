# --- 1) Frontend Angular ---
FROM node:20-alpine AS front
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npx ng build --configuration production

# --- 2) Backend: compila TypeScript a JavaScript ---
FROM node:20-alpine AS back
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/tsconfig.json backend/tsconfig.build.json ./
COPY backend/src ./src
RUN npm run build

# --- 3) Runtime: solo JavaScript compilado y dependencias de producción ---
FROM node:20-alpine
ENV NODE_ENV=production PORT=3000
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY --from=back /app/backend/dist ./dist
COPY backend/migrations ./migrations
COPY --from=front /app/frontend/dist /app/frontend/dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "dist/server.js"]
