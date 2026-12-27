FROM node:22-bookworm
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund && npm run db:generate
COPY . .
RUN npm run build && chown -R node:node /app/.next
RUN chmod a+r package-lock.json package.json tsconfig.json next.config.ts && chmod -R a+rX prisma public src
USER node
ENV NODE_ENV=production
CMD ["node","node_modules/next/dist/bin/next","start","-H","0.0.0.0","-p","3000"]
