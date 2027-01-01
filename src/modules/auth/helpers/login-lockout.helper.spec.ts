import { LoginLockoutHelper } from './login-lockout.helper';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

describe('LoginLockoutHelper', () => {
  describe('computeDurationMs', () => {
    it('debe duplicar la duración en cada bloqueo sucesivo: 5, 10, 20, 40 min', () => {
      // Arrange
      const counts = [1, 2, 3, 4];

      // Act
      const minutes = counts.map(
        (n) => LoginLockoutHelper.computeDurationMs(n) / MINUTE,
      );

      // Assert
      expect(minutes).toEqual([5, 10, 20, 40]);
    });

    it('debe topar la duración en 24 h', () => {
      // Arrange & Act
      const at10 = LoginLockoutHelper.computeDurationMs(10);
      const huge = LoginLockoutHelper.computeDurationMs(10_000);

      // Assert
      expect(at10).toBe(DAY);
      expect(huge).toBe(DAY);
    });

    it('debe tratar un contador menor a 1 como el primer bloqueo', () => {
      // Arrange & Act
      const result = LoginLockoutHelper.computeDurationMs(0);

      // Assert
      expect(result).toBe(5 * MINUTE);
    });
  });

  describe('isLocked', () => {
    const now = new Date('2026-12-20T12:00:00.000Z');

    it('debe ser true solo si lockedUntil es futuro', () => {
      // Arrange
      const future = new Date(now.getTime() + 1000);
      const past = new Date(now.getTime() - 1000);

      // Act & Assert
      expect(LoginLockoutHelper.isLocked(future, now)).toBe(true);
      expect(LoginLockoutHelper.isLocked(past, now)).toBe(false);
      expect(LoginLockoutHelper.isLocked(now, now)).toBe(false);
      expect(LoginLockoutHelper.isLocked(null, now)).toBe(false);
    });
  });

  describe('retryAfterSeconds', () => {
    it('debe redondear hacia arriba y devolver al menos 1', () => {
      // Arrange
      const now = new Date('2026-12-20T12:00:00.000Z');

      // Act & Assert
      expect(
        LoginLockoutHelper.retryAfterSeconds(
          new Date(now.getTime() + 1500),
          now,
        ),
      ).toBe(2);
      expect(
        LoginLockoutHelper.retryAfterSeconds(new Date(now.getTime() - 5), now),
      ).toBe(1);
    });
  });
});
