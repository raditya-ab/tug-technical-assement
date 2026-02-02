import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { CustomLoggerService } from '../logger/custom-logger.service';
import { Request } from 'express';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: CustomLoggerService) {
    this.logger.setContext('Interceptor');
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const { method, url, requestId } = request;
    const controller = context.getClass().name;
    const handler = context.getHandler().name;

    const startTime = Date.now();

    this.logger.debug({
      type: 'HANDLER_START',
      requestId,
      controller,
      handler,
      method,
      url,
    });

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - startTime;

        this.logger.debug({
          type: 'HANDLER_SUCCESS',
          requestId,
          controller,
          handler,
          duration: `${duration}ms`,
        });
      }),
      catchError((error) => {
        const duration = Date.now() - startTime;

        this.logger.error(
          {
            type: 'HANDLER_ERROR',
            requestId,
            controller,
            handler,
            duration: `${duration}ms`,
            error: error.message,
            errorName: error.name,
          },
          error.stack,
        );

        throw error;
      }),
    );
  }
}
