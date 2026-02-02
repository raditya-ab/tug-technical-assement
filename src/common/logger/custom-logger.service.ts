import { Injectable, LoggerService } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export enum LogLevel {
  ERROR = 0,
  WARN = 1,
  LOG = 2,
  DEBUG = 3,
  VERBOSE = 4,
}

@Injectable()
export class CustomLoggerService implements LoggerService {
  private context?: string;
  private logLevel: LogLevel;

  constructor(private configService: ConfigService) {
    const level = this.configService.get<string>('app.logLevel', 'debug');
    this.logLevel = this.getLogLevelFromString(level);
  }

  setContext(context: string) {
    this.context = context;
  }

  private getLogLevelFromString(level: string): LogLevel {
    const levels: Record<string, LogLevel> = {
      error: LogLevel.ERROR,
      warn: LogLevel.WARN,
      log: LogLevel.LOG,
      debug: LogLevel.DEBUG,
      verbose: LogLevel.VERBOSE,
    };
    return levels[level.toLowerCase()] ?? LogLevel.DEBUG;
  }

  private shouldLog(level: LogLevel): boolean {
    return level <= this.logLevel;
  }

  private formatMessage(level: string, message: any, context?: string): string {
    const timestamp = new Date().toISOString();
    const ctx = context || this.context || 'Application';
    const pid = process.pid;

    const messageStr =
      typeof message === 'object' ? JSON.stringify(message) : message;

    return JSON.stringify({
      timestamp,
      level: level.toUpperCase(),
      pid,
      context: ctx,
      message: messageStr,
    });
  }

  private formatMessagePretty(
    level: string,
    message: any,
    context?: string,
  ): string {
    const timestamp = new Date().toISOString();
    const ctx = context || this.context || 'Application';

    const colors: Record<string, string> = {
      ERROR: '\x1b[31m', // Red
      WARN: '\x1b[33m', // Yellow
      LOG: '\x1b[32m', // Green
      DEBUG: '\x1b[36m', // Cyan
      VERBOSE: '\x1b[35m', // Magenta
    };
    const reset = '\x1b[0m';
    const color = colors[level.toUpperCase()] || '';

    const messageStr =
      typeof message === 'object' ? JSON.stringify(message, null, 2) : message;

    return `${color}[${timestamp}] [${level.toUpperCase()}] [${ctx}]${reset} ${messageStr}`;
  }

  private print(
    level: string,
    logLevel: LogLevel,
    message: any,
    context?: string,
    trace?: string,
  ) {
    if (!this.shouldLog(logLevel)) return;

    const isDev = this.configService.get('app.nodeEnv') === 'development';
    const formatted = isDev
      ? this.formatMessagePretty(level, message, context)
      : this.formatMessage(level, message, context);

    switch (logLevel) {
      case LogLevel.ERROR:
        console.error(formatted);
        if (trace) console.error(trace);
        break;
      case LogLevel.WARN:
        console.warn(formatted);
        break;
      default:
        console.log(formatted);
    }
  }

  log(message: any, context?: string) {
    this.print('LOG', LogLevel.LOG, message, context);
  }

  error(message: any, trace?: string, context?: string) {
    this.print('ERROR', LogLevel.ERROR, message, context, trace);
  }

  warn(message: any, context?: string) {
    this.print('WARN', LogLevel.WARN, message, context);
  }

  debug(message: any, context?: string) {
    this.print('DEBUG', LogLevel.DEBUG, message, context);
  }

  verbose(message: any, context?: string) {
    this.print('VERBOSE', LogLevel.VERBOSE, message, context);
  }
}
