import { IoAdapter } from '@nestjs/platform-socket.io';
import { RealtimeIoAdapter } from './realtime-io.adapter';

const mockCreateIOServer = jest.fn();

describe('RealtimeIoAdapter', () => {
  afterEach(() => jest.restoreAllMocks());

  it('debe crear el servidor de sockets con el CORS del origen configurado', () => {
    // Arrange
    jest
      .spyOn(IoAdapter.prototype, 'createIOServer')
      .mockImplementation(mockCreateIOServer);
    const adapter = new RealtimeIoAdapter({} as never, 'https://web.test');

    // Act
    adapter.createIOServer(0);

    // Assert
    expect(mockCreateIOServer).toHaveBeenCalledWith(0, {
      cors: { origin: 'https://web.test', credentials: true },
    });
  });
});
