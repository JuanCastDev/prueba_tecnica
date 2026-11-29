FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY tsconfig.json ./
COPY src ./src
COPY db ./db
USER node
EXPOSE 3000
CMD ["node_modules/.bin/tsx", "src/main.ts"]
