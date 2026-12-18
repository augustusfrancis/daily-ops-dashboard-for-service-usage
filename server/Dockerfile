# Build stage
FROM node:20-alpine

WORKDIR /app

# Copy package files from server directory
COPY server/package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Copy application code and data
COPY server/src/ ./src/
COPY server/schema.sql ./
COPY data ./data

# Expose port
EXPOSE 3001

# Default command (will be overridden in compose to include seed)
CMD ["node", "src/index.js"]
