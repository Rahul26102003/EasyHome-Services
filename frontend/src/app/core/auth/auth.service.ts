import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap, map } from 'rxjs';
import { Router } from '@angular/router';
import { User, LoginRequest, LoginResponse } from '../../shared/models/user.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private readonly API_URL = 'http://localhost:3000';
  private readonly TOKEN_KEY = 'EasyHome Services_token';
  private readonly USER_KEY = 'EasyHome Services_user';

  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  private isLoggedInSubject = new BehaviorSubject<boolean>(false);
  public isLoggedIn$ = this.isLoggedInSubject.asObservable();

  constructor() {
    this.restoreSession();
  }

  /**
   * Restore session from localStorage on app startup / page refresh.
   * Reads the persisted user object and token so the user stays logged in.
   */
  private restoreSession(): void {
    const token = this.getToken();
    const storedUser = localStorage.getItem(this.USER_KEY);

    if (token && storedUser) {
      try {
        const user: User = JSON.parse(storedUser);
        this.currentUserSubject.next(user);
        this.isLoggedInSubject.next(true);

        // Optionally refresh user data from server in background
        if (user.id) {
          this.http.get<User>(`${this.API_URL}/users/${user.id}`).subscribe({
            next: (freshUser) => {
              this.currentUserSubject.next(freshUser);
              localStorage.setItem(this.USER_KEY, JSON.stringify(freshUser));
            },
            error: () => {
              // Server may be down — keep using cached user, don't logout
            }
          });
        }
      } catch {
        // Corrupted data — clear everything
        this.clearSession();
      }
    }
  }

  login(credentials: LoginRequest): Observable<LoginResponse> {
    // Mock login - in real app this would be a POST to /auth/login
    const params = { phone: credentials.phone };
    return this.http.get<User[]>(`${this.API_URL}/users`, { params }).pipe(
      map(users => {
        const user = users.find(u => u.password === credentials.password);
        if (!user) {
          throw new Error('Invalid credentials');
        }

        // Mock JWT token
        const token = this.createMockToken(user);
        return { token, user };
      }),
      tap(response => {
        this.setToken(response.token);
        this.persistUser(response.user);
        this.currentUserSubject.next(response.user);
        this.isLoggedInSubject.next(true);
      })
    );
  }

  private createMockToken(user: User): string {
    // In a real app, this would come from the server
    const header = { alg: 'HS256', typ: 'JWT' };
    const payload = {
      sub: user.id,
      roles: user.roles,
      exp: Math.floor(Date.now() / 1000) + (60 * 60 * 24) // 24 hours
    };

    // Helper to base64url encode
    const base64UrlEncode = (str: string) => {
      return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    };

    const encodedHeader = base64UrlEncode(JSON.stringify(header));
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const signature = 'mocksignature';

    return `${encodedHeader}.${encodedPayload}.${signature}`;
  }

  logout(): void {
    this.clearSession();
    this.router.navigate(['/']);
  }

  private clearSession(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.currentUserSubject.next(null);
    this.isLoggedInSubject.next(false);
  }

  private persistUser(user: User): void {
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  private setToken(token: string): void {
    localStorage.setItem(this.TOKEN_KEY, token);
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  getRoles(): string[] {
    const user = this.getCurrentUser();
    if (user && user.roles) {
      return user.roles;
    }

    // Fallback: try reading from stored user
    const storedUser = localStorage.getItem(this.USER_KEY);
    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        return parsed.roles || [];
      } catch {
        return [];
      }
    }
    return [];
  }

  hasRole(role: string): boolean {
    return this.getRoles().includes(role);
  }
}
