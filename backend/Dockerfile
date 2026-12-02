# Backend Dockerfile (development mode for Phase 2 deployment)
# Uses tsx to run TypeScript directly without full compilation
# Using Debian slim for better Prisma compatibility
FROM node:20-slim

# Install OpenSSL for Prisma
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies (including dev dependencies for tsx)
COPY package*.json ./
COPY prisma ./prisma
RUN npm install

# Create non-root user (Debian style)
RUN groupadd -g 1001 nodejs && \
    useradd -m -s /bin/bash -u 1001 -g nodejs nodejs

USER nodejs

# Copy source code and TypeScript config
COPY --chown=nodejs:nodejs src ./src
COPY tsconfig.json ./

# Start application using npx tsx for TypeScript support with path aliases
CMD ["npx", "tsx", "src/index.ts"]

EXPOSE 3000
