import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { CustomLoggerService } from '../logger/custom-logger.service';
import { v4 as uuidv4 } from 'uuid';

// Extend Express Request to include requestId
declare module 'express' {
  interface Request {
    requestId?: string;
    startTime?: number;
  }
}

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  constructor(private readonly logger: CustomLoggerService) {
    this.logger.setContext('HTTP');
  }

  use(req: Request, res: Response, next: NextFunction) {
    // Generate unique request ID
    const requestId = (req.headers['x-request-id'] as string) || uuidv4();
    req.requestId = requestId;
    req.startTime = Date.now();

    // Set request ID in response header
    res.setHeader('x-request-id', requestId);

    // Log incoming request
    this.logger.log({
      type: 'REQUEST',
      requestId,
      method: req.method,
      url: req.originalUrl,
      query: req.query,
      body: this.sanitizeBody(req.body),
      ip: req.ip || req.headers['x-forwarded-for'],
      userAgent: req.headers['user-agent'],
    });

    // Capture response (keep reference for potential future use)
    const originalSend = res.send;

    // eslint-disable-next-line @typescript-eslint/no-this-alias
    res.send = function (body) {
      return originalSend.call(this, body);
    };

    // Log response on finish
    res.on('finish', () => {
      const duration = Date.now() - (req.startTime || Date.now());

      this.logger.log({
        type: 'RESPONSE',
        requestId,
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        duration: `${duration}ms`,
        contentLength: res.get('content-length'),
      });

      // Log slow requests as warnings
      if (duration > 1000) {
        this.logger.warn({
          type: 'SLOW_REQUEST',
          requestId,
          method: req.method,
          url: req.originalUrl,
          duration: `${duration}ms`,
        });
      }
    });

    // Log errors
    res.on('error', (error) => {
      this.logger.error(
        {
          type: 'RESPONSE_ERROR',
          requestId,
          method: req.method,
          url: req.originalUrl,
          error: error.message,
        },
        error.stack,
      );
    });

    next();
  }

  // Remove sensitive fields from request body
  private sanitizeBody(body: any): any {
    if (!body) return body;

    const sensitiveFields = [
      'password',
      'token',
      'secret',
      'apiKey',
      'authorization',
    ];
    const sanitized = { ...body };

    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
    }

    return sanitized;
  }
}
