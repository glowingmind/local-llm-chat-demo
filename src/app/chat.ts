import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './auth.service';
import { firstValueFrom } from 'rxjs';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  model?: string;
}

export interface ChatSession {
  id: number;
  title: string;
  updated_at: string;
  messages?: ChatMessage[];
}

export interface OllamaModel {
  name: string;
  model: string;
  modified_at: string;
  size: number;
  digest: string;
  details: {
    parent_model: string;
    format: string;
    family: string;
    families: string[];
    parameter_size: string;
    quantization_level: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);

  async getSessions() {
    return firstValueFrom(this.http.get<ChatSession[]>('/api/sessions', {
      headers: this.getHeaders()
    }));
  }

  async createSession(title: string) {
    return firstValueFrom(this.http.post<ChatSession>('/api/sessions', { title }, {
      headers: this.getHeaders()
    }));
  }

  async getSession(id: number) {
    return firstValueFrom(this.http.get<ChatSession>(`/api/sessions/${id}`, {
      headers: this.getHeaders()
    }));
  }

  async updateSessionTitle(id: number, title: string) {
    return firstValueFrom(this.http.patch(`/api/sessions/${id}`, { title }, {
      headers: this.getHeaders()
    }));
  }

  async addMessage(sessionId: number, role: string, content: string) {
    return firstValueFrom(this.http.post(`/api/sessions/${sessionId}/messages`, { role, content }, {
      headers: this.getHeaders()
    }));
  }

  async searchSessions(query: string) {
    return firstValueFrom(this.http.get<ChatSession[]>(`/api/search?q=${query}`, {
      headers: this.getHeaders()
    }));
  }

  async deleteSession(id: number) {
    return firstValueFrom(this.http.delete(`/api/sessions/${id}`, {
      headers: this.getHeaders()
    }));
  }

  async getModels() {
    return firstValueFrom(this.http.get<OllamaModel[]>('/api/models'));
  }

  private getHeaders() {
    return {
      'Authorization': `Bearer ${this.authService.token()}`
    };
  }

  async *chat(messages: ChatMessage[], model: string, sessionId?: number) {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.getHeaders()
      },
      body: JSON.stringify({ messages, model, sessionId }),
    });

    if (!response.ok) {
      throw new Error('Failed to connect to API');
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No reader available');
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.trim()) {
          yield JSON.parse(line);
        }
      }
    }
  }
}
