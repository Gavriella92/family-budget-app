# Works on ARM (Oracle Ampere) and x86. Puppeteer's own Chrome has no Linux-ARM
# build, so we use Debian's Chromium and point the scrapers at it.
FROM node:22-bookworm-slim

ENV PUPPETEER_SKIP_DOWNLOAD=true \
    CHROMIUM_PATH=/usr/bin/chromium \
    TZ=Asia/Jerusalem \
    NODE_ENV=production

RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-noto-core fonts-dejavu-core ca-certificates tzdata \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
COPY db ./db
COPY public ./public

RUN mkdir -p /app/data && chown node:node /app/data
USER node

CMD ["node", "src/cli/check.js"]
