// core/observability/observability.module.ts
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { getClientIp } from '@common/helpers/client-ip.helper';
import { Module } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { AppConfigType, APP_CONFIG } from '@core/config/config-loader';
import { TRACE_ID_HEADER } from '@core/middlewares/trace-id.middleware';
import { IncomingMessage } from 'http';
import { Request } from 'express';
import { format } from 'date-fns';
import { SentryReporterService } from './services/sentry-reporter.service';
import { AllExceptionsFilter } from '@core/filters/http-exception.filter';
import {
  redactHeaders,
  redactMfaBody,
  redactSensitive,
  redactString,
  redactUrl,
} from '@common/helpers/log-redaction.helper';

const MAX_PAYLOAD_SIZE_BYTES = 1024 * 1024; // 1MB

// Sanitización profunda y centralizada: ver `@common/helpers/log-redaction.helper` (OBS-W4-04).
const sanitizePayload = (payload: unknown): unknown =>
  payload ? redactSensitive(payload) : null;

export function formatPayload(payload: unknown): unknown {
  if (!payload) return null;
  try {
    const jsonString = JSON.stringify(payload);
    const contentLength = Buffer.byteLength(jsonString, 'utf8');
    if (contentLength > MAX_PAYLOAD_SIZE_BYTES) {
      return {
        contentType: 'application/json',
        contentLength,
        bodyLogged: false,
        reason: 'Payload supera el límite máximo permitido para logs (1MB)',
      };
    }
    return sanitizePayload(payload);
  } catch {
    return '[Unparsable Payload]';
  }
}

@Module({
  imports: [
    LoggerModule.forRootAsync({
      useFactory: (configService: ConfigType<AppConfigType>) => {
        const targets: any[] = [
          {
            target: 'pino-pretty',
            options: {
              destination: 1,
              colorize: true,
              singleLine: false,
            },
          },
        ];

        // Habilitar Seq únicamente en entornos remotos si está activo
        if (configService.logger?.seqEnabled && configService.env !== 'local') {
          targets.push({
            target: '@autotelic/pino-seq-transport',
            options: {
              loggerOpts: { serverUrl: configService.logger.seqUrl },
            },
          });
        }

        return {
          pinoHttp: {
            base: {
              name: configService.project.name,
              version: configService.project.version,
              environment: configService.env,
              service: configService.project.name,
            },
            // Usar la función de timestamp nativa de Pino optimizada
            timestamp: () =>
              `,"time":"${format(new Date(), 'yyyy-MM-dd HH:mm:ss.SSS')}"`,
            levelKey: 'level',
            messageKey: 'message',
            wrapSerializers: true,

            autoLogging: {
              ignore: (req: IncomingMessage) =>
                req.url?.startsWith('/healthcheck') ?? false, // No spamear logs con las pings de Kubernetes/Terminus
            },

            transport: {
              targets,
            },

            // Respaldo de los serializers: nunca llega al log una cabecera de credenciales ni una
            // cookie, aunque alguien agregue headers al serializer de `req` más adelante.
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'res.headers["set-cookie"]',
              ],
              censor: '***REDACTED***',
            },

            // Las URLs pasan siempre por `redactUrl`: una query string puede traer tokens.
            customReceivedMessage: (req) =>
              `🚀 Start | ${req.method} ${redactUrl(req.url)} | Trace ID: ${req[TRACE_ID_HEADER] || 'N/A'}`,
            customSuccessMessage: (req, res) =>
              `✅ End | ${req.method} ${redactUrl(req.url)} - (${res.statusCode}) | Trace ID: ${req[TRACE_ID_HEADER] || 'N/A'}`,
            customErrorMessage: (req, res) =>
              `❌ Error | ${req.method} ${redactUrl(req.url)} - (${res.statusCode}) | Trace ID: ${req[TRACE_ID_HEADER] || 'N/A'}`,

            customProps: (req: Request, res) => {
              const startTime = (req as any)._startTime || Date.now();
              const latencyMs = Date.now() - startTime;

              return {
                type:
                  res.statusCode >= 200 && res.statusCode < 400
                    ? 'Audit'
                    : 'Warn',
                sessionId: req.headers['x-session-id'] ?? undefined,
                entityId: req.headers['x-entity-id'] ?? undefined,
                traceId:
                  req[TRACE_ID_HEADER] ??
                  req.headers[TRACE_ID_HEADER.toLowerCase()],
                correlationId: req.headers['x-correlation-id'] ?? undefined,
                latencyMs,
                sourceIp: getClientIp(req),
                userAgent: req.headers['user-agent'],
              };
            },

            serializers: {
              req: (req: any) => ({
                method: req.method,
                url: redactUrl(req.url as string),
                headers: redactHeaders({
                  host: req.headers.host,
                  'user-agent': req.headers['user-agent'],
                  accept: req.headers.accept,
                }),
                request: req?.body
                  ? formatPayload(
                      redactMfaBody(
                        (req.originalUrl ?? req.url) as string,
                        req.body,
                      ),
                    )
                  : undefined,
              }),
              res: (res: any) => ({
                statusCode: res.statusCode,
                response: res?.body ? formatPayload(res.body) : undefined,
              }),
              err: (err: any) => ({
                errorMessage:
                  typeof err.message === 'string'
                    ? redactString(err.message as string)
                    : err.message,
                level: 'error',
                stack:
                  configService.env === 'local' && typeof err.stack === 'string'
                    ? redactString(err.stack as string)
                    : undefined,
              }),
            },
          },
        };
      },
      inject: [APP_CONFIG.KEY],
    }),
  ],
  // `AllExceptionsFilter` se registra ACÁ (no en `middleware.config.ts`, que hoy hace `new` a
  // pelo de los 3 filtros globales) porque necesita `SentryReporterService` inyectado — un filtro
  // instanciado con `new` fuera del contenedor de Nest no puede recibir dependencias. Se resuelve
  // con `app.get(AllExceptionsFilter)` en `MiddlewareConfig.setup`.
  providers: [SentryReporterService, AllExceptionsFilter],
  exports: [LoggerModule, SentryReporterService, AllExceptionsFilter],
})
export class ObservabilityModule {}
