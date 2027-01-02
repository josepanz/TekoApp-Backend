import { S3ClientConfig } from '@aws-sdk/client-s3';

/** Tiempo máximo para abrir la conexión con S3/MinIO. */
export const S3_CONNECTION_TIMEOUT_MS = 5_000;
/** Tiempo máximo sin respuesta de S3/MinIO en una operación (las subidas llegan a 9 MB). */
export const S3_REQUEST_TIMEOUT_MS = 30_000;

export interface S3ConnectionSettings {
  region?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  endpoint?: string;
  forcePathStyle?: boolean;
}

/** Configuración del cliente S3 con timeouts explícitos: sin ellos el SDK espera indefinidamente. */
export function buildS3ClientConfig(s3: S3ConnectionSettings): S3ClientConfig {
  return {
    region: s3.region,
    credentials: {
      accessKeyId: s3.accessKeyId ?? '',
      secretAccessKey: s3.secretAccessKey ?? '',
    },
    requestHandler: {
      connectionTimeout: S3_CONNECTION_TIMEOUT_MS,
      requestTimeout: S3_REQUEST_TIMEOUT_MS,
    },
    ...(s3.endpoint
      ? { endpoint: s3.endpoint, forcePathStyle: s3.forcePathStyle }
      : {}),
  };
}
