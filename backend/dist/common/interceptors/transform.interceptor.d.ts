import { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
export declare class TransformInterceptor<T> implements NestInterceptor<T, {
    success: true;
    data: T;
    timestamp: string;
}> {
    intercept(_c: ExecutionContext, next: CallHandler): Observable<{
        success: true;
        data: T;
        timestamp: string;
    }>;
}
