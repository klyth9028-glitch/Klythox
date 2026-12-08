FROM node:22-alpine
WORKDIR /app
COPY server.js index.html style.css app.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png ./
ENV PORT=3000 DATA_DIR=/app/data
RUN mkdir -p /app/data && chown -R node:node /app
VOLUME /app/data
EXPOSE 3000
USER node
CMD ["node", "server.js"]
