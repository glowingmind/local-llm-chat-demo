import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule
  ],
  template: `
    <div class="auth-container">
      <mat-card>
        <mat-card-header>
          <mat-card-title>{{ isLogin() ? 'Sign In' : 'Sign Up' }}</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <form (submit)="onSubmit()">
            <mat-form-field appearance="outline">
              <mat-label>Username</mat-label>
              <input matInput [(ngModel)]="username" name="username" required>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Password</mat-label>
              <input matInput type="password" [(ngModel)]="password" name="password" required>
            </mat-form-field>
            <div class="actions">
              <button mat-raised-button color="primary" type="submit">{{ isLogin() ? 'Login' : 'Sign Up' }}</button>
              <button mat-button type="button" (click)="toggleMode()">
                {{ isLogin() ? 'Need an account? Sign Up' : 'Already have an account? Login' }}
              </button>
            </div>
            @if (error()) {
              <p class="error">{{ error() }}</p>
            }
          </form>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .auth-container {
      display: flex;
      justify-content: center;
      align-items: center;
      height: 100vh;
    }
    mat-card {
      width: 400px;
      padding: 20px;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .error {
      color: red;
      margin-top: 10px;
    }
  `]
})
export class AuthComponent {
  username = '';
  password = '';
  isLogin = signal(true);
  error = signal<string | null>(null);

  constructor(private authService: AuthService, private router: Router) {}

  toggleMode() {
    this.isLogin.update(v => !v);
    this.error.set(null);
  }

  async onSubmit() {
    this.error.set(null);
    try {
      if (this.isLogin()) {
        await this.authService.login(this.username, this.password);
      } else {
        await this.authService.signup(this.username, this.password);
      }
      this.router.navigate(['/chat']);
    } catch (err: any) {
      this.error.set(err.error?.error || 'Authentication failed');
    }
  }
}
