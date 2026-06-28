import { Component, signal, ViewChild, ElementRef, effect, Pipe, PipeTransform, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChatService, ChatMessage, ChatSession, OllamaModel } from '../chat';
import { AuthService } from '../auth.service';
import { ThemeService } from '../theme.service';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatToolbarModule } from '@angular/material/toolbar';
import { CommonModule, DatePipe } from '@angular/common';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';
import { marked } from 'marked';
import hljs from 'highlight.js';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { map, shareReplay } from 'rxjs/operators';
import { toSignal } from '@angular/core/rxjs-interop';

@Pipe({
  name: 'markdown',
  standalone: true,
  pure: false
})
export class MarkdownPipe implements PipeTransform {
  private renderer: any;

  constructor(private sanitizer: DomSanitizer) {
    this.renderer = new marked.Renderer();
    
    // Override the code renderer for highlight.js and line numbers
    this.renderer.code = (token: any) => {
      const text = token.text;
      const lang = token.lang;
      const language = lang && hljs.getLanguage(lang) ? lang : 'plaintext';
      let highlighted: string;
      try {
        highlighted = (hljs as any).highlight(text, { language }).value;
      } catch (e) {
        console.warn('Highlighting failed:', e);
        highlighted = text;
      }
      
      const lines = highlighted.split('\n');
      
      const linesWithNumbers = lines
        .map((line, index) => `<span class="line"><span class="line-number">${index + 1}</span>${line}</span>`)
        .join('\n');
        
      return `<pre><code class="hljs language-${language}">${linesWithNumbers}</code></pre>`;
    };
  }

  transform(value: string): SafeHtml {
    if (!value) return '';
    try {
      // Use parseSync to ensure synchronous behavior
      const html = marked.parse(value, { renderer: this.renderer }) as string;
      return this.sanitizer.bypassSecurityTrustHtml(html);
    } catch (e) {
      console.error('Markdown parsing error:', e);
      return value;
    }
  }
}

@Component({
  selector: 'app-chat',
  templateUrl: './chat.html',
  styleUrl: './chat.scss',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatSidenavModule,
    MatListModule,
    MatSelectModule,
    MatTooltipModule,
    MatToolbarModule,
    MarkdownPipe,
    DatePipe
  ],
  animations: [
    trigger('listAnimation', [
      transition('* <=> *', [
        query(':enter', [
          style({ opacity: 0, transform: 'translateY(20px)' }),
          stagger('100ms', [
            animate('300ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
          ])
        ], { optional: true })
      ])
    ])
  ]
})
export class ChatComponent implements OnInit {
  @ViewChild('scrollMe') private myScrollContainer!: ElementRef;
  @ViewChild('sidenav') sidenav!: any;

  messages = signal<ChatMessage[]>([]);
  newMessage = signal<string>('');
  isTyping = signal<boolean>(false);
  
  sessions = signal<ChatSession[]>([]);
  currentSession = signal<ChatSession | null>(null);
  searchQuery = signal<string>('');
  models = signal<OllamaModel[]>([]);
  selectedModel = signal<string>('qwen2.5-coder:7b');

  private chatService = inject(ChatService);
  public authService = inject(AuthService);
  public themeService = inject(ThemeService);
  private router = inject(Router);
  private breakpointObserver = inject(BreakpointObserver);

  isHandset = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset)
      .pipe(
        map(result => result.matches),
        shareReplay()
      )
  );

  constructor() {
    effect(() => {
      this.messages();
      setTimeout(() => this.scrollToBottom(), 10);
    });
  }

  async ngOnInit() {
    if (!this.authService.isAuthenticated) {
      this.router.navigate(['/login']);
      return;
    }
    await Promise.all([
      this.loadSessions(),
      this.loadModels()
    ]);
  }

  async loadModels() {
    try {
      const models = await this.chatService.getModels();
      this.models.set(models);
      if (models.length > 0 && !models.find(m => m.name === this.selectedModel())) {
        this.selectedModel.set(models[0].name);
      }
    } catch (e) {
      console.error('Failed to load models:', e);
    }
  }

  async loadSessions() {
    const sessions = await this.chatService.getSessions();
    this.sessions.set(sessions);
  }

  async onSearch() {
    if (this.searchQuery().trim()) {
      const results = await this.chatService.searchSessions(this.searchQuery());
      this.sessions.set(results);
    } else {
      await this.loadSessions();
    }
  }

  async selectSession(session: ChatSession) {
    const previousSession = this.currentSession();
    
    // If selecting a different session, check if the previous one was empty and delete it
    if (previousSession && previousSession.id !== session.id && this.messages().length === 0) {
      await this.chatService.deleteSession(previousSession.id);
      await this.loadSessions();
    }

    const fullSession = await this.chatService.getSession(session.id);
    this.currentSession.set(fullSession);
    this.messages.set(fullSession.messages || []);
    this.editingTitle.set(false);
    if (this.isHandset()) {
      this.sidenav.close();
    }
  }

  scrollToBottom(): void {
    try {
      this.myScrollContainer.nativeElement.scrollTop = this.myScrollContainer.nativeElement.scrollHeight;
    } catch (err) {}
  }

  async startNewChat() {
    // If the current chat is already empty, just stay here and close sidenav
    if (this.currentSession() && this.messages().length === 0) {
      if (this.isHandset()) {
        this.sidenav.close();
      }
      return;
    }

    // Check if there's any other empty session in the list
    const emptySession = this.sessions().find(s => s.title === 'New Chat');
    if (emptySession) {
      await this.selectSession(emptySession);
      return;
    }

    const session = await this.chatService.createSession('New Chat');
    this.currentSession.set(session);
    this.messages.set([]);
    this.editingTitle.set(false);
    await this.loadSessions();
    
    if (this.isHandset()) {
      this.sidenav.close();
    }
  }

  async deleteSession(event: MouseEvent, session: ChatSession) {
    event.stopPropagation();
    if (confirm(`Are you sure you want to delete "${session.title}"?`)) {
      await this.chatService.deleteSession(session.id);
      
      if (this.currentSession()?.id === session.id) {
        this.currentSession.set(null);
        this.messages.set([]);
      }
      
      await this.loadSessions();
    }
  }

  editingTitle = signal<boolean>(false);
  newTitle = signal<string>('');

  startEditingTitle() {
    if (this.currentSession()) {
      this.newTitle.set(this.currentSession()!.title);
      this.editingTitle.set(true);
    }
  }

  async saveTitle() {
    const session = this.currentSession();
    const title = this.newTitle().trim();
    if (session && title) {
      await this.chatService.updateSessionTitle(session.id, title);
      this.currentSession.set({ ...session, title });
      this.editingTitle.set(false);
      await this.loadSessions();
    }
  }

  async sendMessage() {
    const currentMessage = this.newMessage().trim();
    if (currentMessage && !this.isTyping()) {
      const isFirstMessage = !this.currentSession() || this.messages().length === 0;

      // Create session if not exists
      if (!this.currentSession()) {
        await this.startNewChat();
      }

      const userMessage: ChatMessage = { role: 'user', content: currentMessage };
      this.messages.update(m => [...m, userMessage]);
      this.newMessage.set('');
      this.isTyping.set(true);

      const session = this.currentSession()!;
      const sessionId = session.id;

      // Update title if it's the first message and title is "New Chat"
      if (isFirstMessage && session.title === 'New Chat') {
        const title = currentMessage.length > 64 ? currentMessage.substring(0, 61) + '...' : currentMessage;
        await this.chatService.updateSessionTitle(sessionId, title);
        this.currentSession.set({ ...session, title });
      }
      
      // Save user message
      await this.chatService.addMessage(sessionId, 'user', currentMessage);

      try {
        const response = await this.chatService.chat(this.messages(), this.selectedModel(), sessionId);
        
        const assistantMessage: ChatMessage = { 
          role: 'assistant', 
          content: '',
          model: this.selectedModel()
        };
        this.messages.update(m => [...m, assistantMessage]);

        let assistantFullContent = '';
        for await (const part of response) {
          assistantFullContent += part.message.content;
          this.messages.update(m => {
            const last = m[m.length - 1];
            if (last && last.role === 'assistant') {
              return [...m.slice(0, -1), { ...last, content: last.content + part.message.content }];
            }
            return m;
          });
        }
        
        // Save assistant message
        await this.chatService.addMessage(sessionId, 'assistant', assistantFullContent);
        await this.loadSessions(); // Update titles/timestamps
      } catch (error) {
        console.error('Error sending message:', error);
      } finally {
        this.isTyping.set(false);
      }
    }
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
