import { RequestLoggerMiddleware } from './request-logger.middleware';
import { CustomLoggerService } from '../logger/custom-logger.service';
import { Request, Response } from 'express';

describe('RequestLoggerMiddleware', () => {
  let middleware: RequestLoggerMiddleware;
  let mockLogger: Partial<CustomLoggerService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: jest.Mock;

  beforeEach(() => {
    mockLogger = {
      setContext: jest.fn(),
      log: jest.fn(),
      debug: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };

    mockRequest = {
      method: 'POST',
      originalUrl: '/api/v1/transactions/webhook',
      headers: {
        'user-agent': 'test-agent',
      },
      query: {},
      body: { cardNumber: 'CARD-001', amount: 50 },
      ip: '127.0.0.1',
    };

    const finishCallbacks: ((this: Response) => void)[] = [];
    const errorCallbacks: ((this: Response, error: Error) => void)[] = [];

    mockResponse = {
      setHeader: jest.fn(),
      get: jest.fn().mockReturnValue('100'),
      statusCode: 200,
      send: jest.fn().mockReturnThis(),
      on: jest.fn().mockImplementation((event: string, callback: any) => {
        if (event === 'finish') finishCallbacks.push(callback);
        if (event === 'error') errorCallbacks.push(callback);
        return mockResponse as Response;
      }),
    };

    // Store callbacks for triggering
    (mockResponse as any)._finishCallbacks = finishCallbacks;
    (mockResponse as any)._errorCallbacks = errorCallbacks;

    mockNext = jest.fn();

    middleware = new RequestLoggerMiddleware(mockLogger as CustomLoggerService);
  });

  it('should be defined', () => {
    expect(middleware).toBeDefined();
  });

  describe('use', () => {
    it('should set request ID and log incoming request', () => {
      middleware.use(
        mockRequest as Request,
        mockResponse as Response,
        mockNext,
      );

      expect(mockRequest.requestId).toBeDefined();
      expect(mockResponse.setHeader).toHaveBeenCalledWith(
        'x-request-id',
        expect.any(String),
      );
      expect(mockLogger.log).toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
    });

    it('should use existing request ID from header', () => {
      mockRequest.headers = {
        ...mockRequest.headers,
        'x-request-id': 'existing-id',
      };

      middleware.use(
        mockRequest as Request,
        mockResponse as Response,
        mockNext,
      );

      expect(mockRequest.requestId).toBe('existing-id');
    });

    it('should log response on finish', () => {
      middleware.use(
        mockRequest as Request,
        mockResponse as Response,
        mockNext,
      );

      // Trigger finish event
      const finishCallbacks = (mockResponse as any)._finishCallbacks;
      finishCallbacks.forEach((cb: any) => cb.call(mockResponse));

      // Should have logged request and response
      expect(mockLogger.log).toHaveBeenCalledTimes(2);
    });

    it('should warn on slow requests', () => {
      middleware.use(
        mockRequest as Request,
        mockResponse as Response,
        mockNext,
      );

      // Set startTime to simulate slow request (after middleware sets it)
      mockRequest.startTime = Date.now() - 2000; // 2 seconds ago

      // Trigger finish event
      const finishCallbacks = (mockResponse as any)._finishCallbacks;
      finishCallbacks.forEach((cb: any) => cb.call(mockResponse));

      expect(mockLogger.warn).toHaveBeenCalled();
    });

    it('should sanitize sensitive fields in body', () => {
      mockRequest.body = {
        cardNumber: 'CARD-001',
        password: 'secret123',
        token: 'abc123',
      };

      middleware.use(
        mockRequest as Request,
        mockResponse as Response,
        mockNext,
      );

      const logCall = (mockLogger.log as jest.Mock).mock.calls[0][0];
      expect(logCall.body.password).toBe('[REDACTED]');
      expect(logCall.body.token).toBe('[REDACTED]');
      expect(logCall.body.cardNumber).toBe('CARD-001');
    });

    it('should handle response errors', () => {
      middleware.use(
        mockRequest as Request,
        mockResponse as Response,
        mockNext,
      );

      // Trigger error event
      const errorCallbacks = (mockResponse as any)._errorCallbacks;
      const testError = new Error('Test error');
      errorCallbacks.forEach((cb: any) => cb.call(mockResponse, testError));

      expect(mockLogger.error).toHaveBeenCalled();
    });
  });
});
