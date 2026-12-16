FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY scripts/collect-water-level*.mjs scripts/
COPY src/data/water-stations.json src/data/
USER node
RUN node scripts/collect-water-level.test.mjs
CMD ["node", "scripts/collect-water-level.mjs"]
