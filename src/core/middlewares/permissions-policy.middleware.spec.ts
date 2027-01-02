import { Request, Response } from 'express';
import {
  PERMISSIONS_POLICY,
  permissionsPolicyMiddleware,
} from './permissions-policy.middleware';

describe('permissionsPolicyMiddleware', () => {
  it('niega cámara, micrófono, ubicación y pagos y sigue la cadena', () => {
    const setHeader = jest.fn();
    const next = jest.fn();

    permissionsPolicyMiddleware(
      {} as Request,
      { setHeader } as unknown as Response,
      next,
    );

    expect(setHeader).toHaveBeenCalledWith(
      'Permissions-Policy',
      PERMISSIONS_POLICY,
    );
    for (const feature of ['camera', 'microphone', 'geolocation', 'payment']) {
      expect(PERMISSIONS_POLICY).toContain(`${feature}=()`);
    }
    expect(next).toHaveBeenCalledTimes(1);
  });
});
