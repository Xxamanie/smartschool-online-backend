# Build stage
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Production stage
FROM node:18-alpine

WORKDIR /app

# Copy package files and built assets
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/ecosystem.config.js ./

# Install production dependencies only
RUN npm ci --only=production

# Install PM2 globally
RUN npm install -g pm2

# Create necessary directories
RUN mkdir -p logs/pm2

# Expose port
EXPOSE 3000

# Start the application using PM2
CMD ["pm2-runtime", "start", "ecosystem.config.js", "--env", "production"]