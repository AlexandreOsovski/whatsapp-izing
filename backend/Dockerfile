FROM node:20-bullseye-slim

WORKDIR /app

ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH="/usr/bin/chromium"

# Pacotes essenciais
RUN apt-get update && apt-get install -y \
  chromium \
  chromium-driver \
  ffmpeg \
  python3 \
  make \
  g++ \
  build-essential \
  wget \
  nano \
  ca-certificates \
  git \
  && rm -rf /var/lib/apt/lists/*

# Permissão geral para dev
RUN chmod -R 777 /app

# Copiar apenas o necessário para instalar dependências
COPY package*.json ./

# Instalar dependências
RUN npm install --legacy-peer-deps

# Expor porta
EXPOSE 3100

# Comando padrão (será sobrescrito pelo docker-compose)
CMD ["tail", "-f", "/dev/null"]