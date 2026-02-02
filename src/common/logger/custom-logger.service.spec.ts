import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CustomLoggerService, LogLevel } from './custom-logger.service';

describe('CustomLoggerService', () => {
  let service: CustomLoggerService;
  let consoleSpy: {
    log: jest.SpyInstance;
    error: jest.SpyInstance;
    warn: jest.SpyInstance;
  };

  beforeEach(async () => {
    consoleSpy = {
      log: jest.spyOn(console, 'log').mockImplementation(),
      error: jest.spyOn(console, 'error').mockImplementation(),
      warn: jest.spyOn(console, 'warn').mockImplementation(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomLoggerService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'app.logLevel') return 'debug';
              if (key === 'app.nodeEnv') return 'development';
              return undefined;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<CustomLoggerService>(CustomLoggerService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('setContext', () => {
    it('should set the context', () => {
      service.setContext('TestContext');
      service.log('test message');

      expect(consoleSpy.log).toHaveBeenCalled();
      const logOutput = consoleSpy.log.mock.calls[0][0];
      expect(logOutput).toContain('TestContext');
    });
  });

  describe('log', () => {
    it('should log a message', () => {
      service.log('test log message');

      expect(consoleSpy.log).toHaveBeenCalled();
      const logOutput = consoleSpy.log.mock.calls[0][0];
      expect(logOutput).toContain('LOG');
      expect(logOutput).toContain('test log message');
    });

    it('should log with custom context', () => {
      service.log('test message', 'CustomContext');

      expect(consoleSpy.log).toHaveBeenCalled();
      const logOutput = consoleSpy.log.mock.calls[0][0];
      expect(logOutput).toContain('CustomContext');
    });

    it('should log object messages', () => {
      service.log({ key: 'value' });

      expect(consoleSpy.log).toHaveBeenCalled();
    });
  });

  describe('error', () => {
    it('should log an error message', () => {
      service.error('test error message');

      expect(consoleSpy.error).toHaveBeenCalled();
      const logOutput = consoleSpy.error.mock.calls[0][0];
      expect(logOutput).toContain('ERROR');
    });

    it('should log error with stack trace', () => {
      const stack = 'Error stack trace';
      service.error('test error', stack);

      expect(consoleSpy.error).toHaveBeenCalledTimes(2);
    });
  });

  describe('warn', () => {
    it('should log a warning message', () => {
      service.warn('test warning message');

      expect(consoleSpy.warn).toHaveBeenCalled();
      const logOutput = consoleSpy.warn.mock.calls[0][0];
      expect(logOutput).toContain('WARN');
    });
  });

  describe('debug', () => {
    it('should log a debug message', () => {
      service.debug('test debug message');

      expect(consoleSpy.log).toHaveBeenCalled();
      const logOutput = consoleSpy.log.mock.calls[0][0];
      expect(logOutput).toContain('DEBUG');
    });
  });

  describe('verbose', () => {
    it('should not log verbose messages when log level is debug', () => {
      service.verbose('test verbose message');

      // verbose is level 4, debug is level 3, so verbose should not be logged
      expect(consoleSpy.log).not.toHaveBeenCalled();
    });
  });

  describe('log level filtering', () => {
    it('should respect log level configuration', async () => {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          CustomLoggerService,
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn((key: string) => {
                if (key === 'app.logLevel') return 'error';
                if (key === 'app.nodeEnv') return 'development';
                return undefined;
              }),
            },
          },
        ],
      }).compile();

      const errorOnlyService =
        module.get<CustomLoggerService>(CustomLoggerService);

      consoleSpy.log.mockClear();
      consoleSpy.warn.mockClear();

      errorOnlyService.log('should not appear');
      errorOnlyService.warn('should not appear');
      errorOnlyService.debug('should not appear');

      expect(consoleSpy.log).not.toHaveBeenCalled();
      expect(consoleSpy.warn).not.toHaveBeenCalled();
    });
  });
});

describe('LogLevel enum', () => {
  it('should have correct values', () => {
    expect(LogLevel.ERROR).toBe(0);
    expect(LogLevel.WARN).toBe(1);
    expect(LogLevel.LOG).toBe(2);
    expect(LogLevel.DEBUG).toBe(3);
    expect(LogLevel.VERBOSE).toBe(4);
  });
});
