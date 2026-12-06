FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production PORT=3000

# No npm dependencies: just copy the app.
COPY package.json server.js index.html play.html nosleep.min.js manifest.webmanifest ./
COPY icons ./icons
# Photos are mounted as a volume at runtime (see docker-compose.yml), so they stay out of the image.
RUN mkdir -p photos && chown -R node:node /app

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:3000/api/info >/dev/null || exit 1

CMD ["node", "server.js"]
