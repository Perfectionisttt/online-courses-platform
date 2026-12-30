import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthResponse, UserRole } from './models';

const STORAGE_KEY = 'learnhub-auth';

/**
 * Holds the logged-in user in a signal (navbar/pages update instantly when it
 * changes) and persists the JWT in localStorage so a refresh keeps the session.
 * Same pattern as the ClinicBooking frontend.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _user = signal<AuthResponse | null>(this.restore());
  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => this._user() !== null);
  readonly role = computed<UserRole | null>(() => this._user()?.role ?? null);

  constructor(private http: HttpClient) {}

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/login`, { email, password })
      .pipe(tap(u => this.save(u)));
  }

  register(payload: {
    fullName: string; email: string; password: string; role: 'Student' | 'Instructor';
  }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/register`, payload)
      .pipe(tap(u => this.save(u)));
  }

  logout(): void {
    localStorage.removeItem(STORAGE_KEY);
    this._user.set(null);
  }

  get token(): string | null { return this._user()?.token ?? null; }
  hasRole(...roles: UserRole[]): boolean {
    const r = this.role();
    return r !== null && roles.includes(r);
  }

  private save(user: AuthResponse): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    this._user.set(user);
  }

  private restore(): AuthResponse | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const user = JSON.parse(raw) as AuthResponse;
      // Drop expired tokens instead of sending them and collecting 401s.
      const payload = JSON.parse(atob(user.token.split('.')[1])) as { exp?: number };
      if (payload.exp && payload.exp * 1000 < Date.now()) return null;
      return user;
    } catch { return null; }
  }
}
