# =====================================================================================================================
# Stage 1: Build
# =====================================================================================================================
FROM node:22-alpine AS builder

RUN corepack enable && corepack use pnpm@10.4

WORKDIR /app

# Copiar manifiestos de dependencias primero — optimiza cache de capas.
# Docker solo re-ejecuta pnpm install si package.json, pnpm-lock.yaml o patches/ cambian.
# patches/ es obligatorio: pnpm resuelve pnpm.patchedDependencies (package.json) leyendo
# el .patch referenciado ANTES de instalar — sin esta línea, `pnpm install` en esta capa
# rompe con ENOENT porque el patch todavía no existe en el build context de esta etapa
# (recién se copiaba con el resto del código fuente unas líneas más abajo).
COPY package.json pnpm-lock.yaml .npmrc ./
COPY patches ./patches
RUN pnpm install --frozen-lockfile

# Copiar schema de Prisma antes de generate (separado del código fuente)
COPY prisma ./prisma
RUN pnpm exec prisma generate

# Copiar el resto del código fuente y compilar
COPY . .
RUN pnpm build
# El runtime ejecuta `node dist/main`: si un .ts fuera de src/ entra al build, tsc mueve la salida a
# dist/src/ y la imagen no arranca. Fallar acá en vez de en el deploy.
RUN test -f dist/main.js

# Eliminar devDependencies — deja solo lo necesario para producción
# Capa separada a propósito: mantiene el cache de `pnpm build`.
# hadolint ignore=DL3059
RUN pnpm prune --prod

# =====================================================================================================================
# Stage 2: Production
# =====================================================================================================================
FROM node:22-alpine AS prod

# Sin pin de paquetes apk: Alpine retira versiones viejas del índice y un pin exacto rompe el
# build; la reproducibilidad la da la base node:22-alpine y el escaneo Trivy de la imagen.
# hadolint ignore=DL3018
RUN apk update && \
    apk upgrade --no-cache && \
    apk add --no-cache openssl tzdata && \
    # npm, npx, corepack y yarn solo se usan en el build; en runtime solo corre `node dist/main`.
    # Sacarlos elimina de la imagen sus dependencias embebidas (tar, cross-spawn, etc.) y reduce
    # la superficie de ataque y el ruido de Trivy.
    rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-* && \
    cp /usr/share/zoneinfo/Etc/GMT+3 /etc/localtime && \
    echo "Etc/GMT+3" > /etc/timezone

ENV NODE_ENV=production
# Offset fijo UTC-3 (Ley 7127 - Paraguay abolio el horario de verano), no la zona IANA
# America/Asuncion (sigue cargando reglas de DST y depende del tzdata del host - ver
# .agents/rules/datetime.md). Etc/GMT+3 usa signo invertido por convencion POSIX (GMT+3 = UTC-3).
ENV TZ=Etc/GMT+3

WORKDIR /app

RUN addgroup -g 1001 -S nodeapp && \
    adduser -S nodeuser -u 1001 -G nodeapp

# Copiar solo los artefactos necesarios desde el builder
COPY --from=builder --chown=nodeuser:nodeapp /app/node_modules ./node_modules
COPY --from=builder --chown=nodeuser:nodeapp /app/dist ./dist
COPY --from=builder --chown=nodeuser:nodeapp /app/package.json ./package.json
COPY --from=builder --chown=nodeuser:nodeapp /app/prisma ./prisma
COPY --from=builder --chown=nodeuser:nodeapp /app/scripts/docker/start.mjs ./start.mjs

# UID numérico: Kubernetes (runAsNonRoot) no puede verificar un usuario por nombre.
USER 1001

EXPOSE 3000

# start.mjs migra antes de arrancar solo si RUN_MIGRATIONS_ON_START=true.
CMD ["node", "start.mjs"]
