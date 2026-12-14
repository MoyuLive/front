FROM node:22-alpine AS builder

WORKDIR /build

RUN corepack enable && corepack prepare pnpm@11.5.2 --activate

COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
RUN pnpm install --frozen-lockfile

COPY . .

ARG VITE_STREAMSERVER
ARG VITE_RTMP_HOST
ARG VITE_WHEP_BASE
ARG VITE_WHIP_BASE
ARG VITE_SRT_HOST
ARG VITE_API_BASE
ARG VITE_ICE_SERVERS

RUN pnpm build

FROM nginx:1.27-alpine

COPY --from=builder /build/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
