# Build stage
FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Copy application code
COPY src/ ./src/
COPY schema.sql ./

# Expose port
EXPOSE 3001

# Default command (will be overridden in compose to include seed)
CMD ["node", "src/index.js"]
