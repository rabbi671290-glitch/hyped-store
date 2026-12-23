FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist
COPY server ./server
COPY public ./public

RUN mkdir -p data public/uploads && chown -R node:node /app
USER node

EXPOSE 3001
CMD ["node", "server/index.js"]
