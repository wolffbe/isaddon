FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY apps.js db.js ./
COPY routes ./routes
COPY public ./public
EXPOSE 8080
CMD ["node", "apps.js"]
