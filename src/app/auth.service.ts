import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs/operators';
import { firstValueFrom } from 'rxjs';

export interface User {
  id: number;
  username: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  currentUser = signal<User | null>(null);
  token = signal<string | null>(localStorage.getItem('token'));

  constructor(private http: HttpClient) {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      this.currentUser.set(JSON.parse(savedUser));
    }
  }

  get isAuthenticated() {
    return !!this.token();
  }

  async signup(username: string, password: string) {
    const res = await firstValueFrom(this.http.post<AuthResponse>('/api/auth/signup', { username, password }));
    this.saveAuth(res);
    return res;
  }

  async login(username: string, password: string) {
    const res = await firstValueFrom(this.http.post<AuthResponse>('/api/auth/login', { username, password }));
    this.saveAuth(res);
    return res;
  }

  logout() {
    this.currentUser.set(null);
    this.token.set(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  private saveAuth(res: AuthResponse) {
    this.currentUser.set(res.user);
    this.token.set(res.token);
    localStorage.setItem('token', res.token);
    localStorage.setItem('user', JSON.stringify(res.user));
  }
}
