FROM node:20-alpine

WORKDIR /app

# Install git for cloning user repositories
RUN apk add --no-cache git

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy application files
COPY server.js ./

# Create directories for data
RUN mkdir -p /app/data /app/deployments

# Expose port
EXPOSE 3001

# Start the application
CMD ["node", "server.js"]
