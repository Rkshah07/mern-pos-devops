# Use official Node.js runtime as parent image
FROM node:18-alpine

# Set working directory in container
WORKDIR /usr/src/app

# Copy package files and install production dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy remaining source code
COPY . .

# Expose port and configure start command
EXPOSE 5000
ENV NODE_ENV=production

CMD ["node", "src/app.js"]
