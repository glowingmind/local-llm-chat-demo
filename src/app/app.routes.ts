import { Routes } from '@angular/router';
import { AuthComponent } from './auth/auth';
import { ChatComponent } from './chat/chat';

export const routes: Routes = [
  { path: 'login', component: AuthComponent },
  { path: 'chat', component: ChatComponent },
  { path: '', redirectTo: '/chat', pathMatch: 'full' }
];
