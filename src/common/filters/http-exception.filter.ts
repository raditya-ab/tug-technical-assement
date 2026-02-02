import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { CustomLoggerService } from '../logger/custom-logger.service';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: CustomLoggerService) {
    this.logger.setContext('ExceptionFilter');
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status: number;
    let message: string | object;
    let errorName: string;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      message =
        typeof exceptionResponse === 'object'
          ? exceptionResponse
          : { message: exceptionResponse };
      errorName = exception.name;
    } else if (exception instanceof Error) {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      message = { message: 'Internal server error' };
      errorName = exception.name;

      // Log full error for internal errors
      this.logger.error(
        {
          type: 'UNHANDLED_EXCEPTION',
          requestId: request.requestId,
          error: exception.message,
          errorName: exception.name,
        },
        exception.stack,
      );
    } else {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      message = { message: 'Internal server error' };
      errorName = 'UnknownError';
    }

    const errorResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      requestId: request.requestId,
      ...(typeof message === 'object' ? message : { message }),
    };

    // Log all HTTP exceptions
    this.logger.warn({
      type: 'HTTP_EXCEPTION',
      requestId: request.requestId,
      statusCode: status,
      errorName,
      path: request.url,
      method: request.method,
      message: typeof message === 'object' ? JSON.stringify(message) : message,
    });

    response.status(status).json(errorResponse);
  }
}
