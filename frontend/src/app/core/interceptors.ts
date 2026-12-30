import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { ProblemDetails } from './models';

/** Attaches the JWT to every outgoing request (when logged in). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token;
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};

/**
 * On 401 the session is dead (expired/invalid token): log out and go to login,
 * keeping returnUrl. Login/register requests themselves are excluded so a wrong
 * password shows an inline error instead of redirecting.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return next(req).pipe(catchError((err: HttpErrorResponse) => {
    const isAuthCall = req.url.includes('/auth/login') || req.url.includes('/auth/register');
    if (err.status === 401 && auth.isLoggedIn() && !isAuthCall) {
      auth.logout();
      void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
    }
    return throwError(() => err);
  }));
};

/** Extracts a human-readable message from an API ProblemDetails error. */
export function apiErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const httpErr = err as HttpErrorResponse;
  const problem = httpErr?.error as ProblemDetails | undefined;
  if (problem?.detail) return problem.detail;
  // ASP.NET validation errors: { errors: { Field: ["msg"] } }
  if (problem?.errors) {
    const first = Object.values(problem.errors).flat()[0];
    if (first) return first;
  }
  if (problem?.title) return problem.title;
  if (httpErr?.status === 0) return 'Cannot reach the server. Is the API running?';
  return fallback;
}
