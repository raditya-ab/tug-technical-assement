import { ExecutionContext, CallHandler } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { LoggingInterceptor } from './logging.interceptor';
import { CustomLoggerService } from '../logger/custom-logger.service';

describe('LoggingInterceptor', () => {
  let interceptor: LoggingInterceptor;
  let mockLogger: Partial<CustomLoggerService>;

  beforeEach(() => {
    mockLogger = {
      setContext: jest.fn(),
      log: jest.fn(),
      debug: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };

    interceptor = new LoggingInterceptor(mockLogger as CustomLoggerService);
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  describe('intercept', () => {
    const mockRequest = {
      method: 'POST',
      url: '/test',
      requestId: 'req-123',
    };

    const mockExecutionContext = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
      getClass: () => ({ name: 'TestController' }),
      getHandler: () => ({ name: 'testMethod' }),
    } as unknown as ExecutionContext;

    it('should log handler start and success', (done) => {
      const mockCallHandler: CallHandler = {
        handle: () => of({ data: 'test' }),
      };

      interceptor.intercept(mockExecutionContext, mockCallHandler).subscribe({
        next: () => {
          expect(mockLogger.debug).toHaveBeenCalledTimes(2);
          done();
        },
        error: done,
      });
    });

    it('should log handler start and error on failure', (done) => {
      const testError = new Error('Test error');
      const mockCallHandler: CallHandler = {
        handle: () => throwError(() => testError),
      };

      interceptor.intercept(mockExecutionContext, mockCallHandler).subscribe({
        next: () => done(new Error('Should not succeed')),
        error: (err) => {
          expect(mockLogger.debug).toHaveBeenCalled();
          expect(mockLogger.error).toHaveBeenCalled();
          expect(err).toBe(testError);
          done();
        },
      });
    });

    it('should include request details in logs', (done) => {
      const mockCallHandler: CallHandler = {
        handle: () => of({ data: 'test' }),
      };

      interceptor.intercept(mockExecutionContext, mockCallHandler).subscribe({
        next: () => {
          const startLogCall = (mockLogger.debug as jest.Mock).mock.calls[0][0];
          expect(startLogCall.type).toBe('HANDLER_START');
          expect(startLogCall.requestId).toBe('req-123');
          expect(startLogCall.controller).toBe('TestController');
          expect(startLogCall.handler).toBe('testMethod');
          done();
        },
        error: done,
      });
    });
  });
});
