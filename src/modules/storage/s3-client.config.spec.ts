import {
  buildS3ClientConfig,
  S3_CONNECTION_TIMEOUT_MS,
  S3_REQUEST_TIMEOUT_MS,
} from './s3-client.config';

describe('buildS3ClientConfig', () => {
  it('fija timeouts de conexión y de respuesta', () => {
    const config = buildS3ClientConfig({ region: 'us-east-1' });

    expect(config.requestHandler).toEqual({
      connectionTimeout: S3_CONNECTION_TIMEOUT_MS,
      requestTimeout: S3_REQUEST_TIMEOUT_MS,
    });
    expect(config.endpoint).toBeUndefined();
  });

  it('usa el endpoint y path-style solo para proveedores compatibles (MinIO)', () => {
    const config = buildS3ClientConfig({
      region: 'us-east-1',
      endpoint: 'http://localhost:59000',
      forcePathStyle: true,
    });

    expect(config.endpoint).toBe('http://localhost:59000');
    expect(config.forcePathStyle).toBe(true);
  });
});
