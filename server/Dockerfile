FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
# bcrypt ships prebuilt binaries for musl; build tools are only a fallback.
RUN apk add --no-cache --virtual .build python3 make g++ \
    && npm ci --omit=dev \
    && apk del .build

COPY . .
RUN mkdir -p uploads/covers && chown -R node:node uploads
USER node

EXPOSE 5000
CMD ["node", "src/server.js"]
