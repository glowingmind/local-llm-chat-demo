import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import cors from 'cors';
import { Ollama } from 'ollama';
import db from './db';
import { signup, login, verifyToken, User } from './auth';

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 9999;
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://localhost:11434';

app.use(cors());
app.use(express.json());

const ollama = new Ollama({ host: OLLAMA_HOST });

// Middleware to protect routes
const authenticate = (req: any, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const token = authHeader.split(' ')[1];
  const user = verifyToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Invalid token' });
  }
  req.user = user;
  next();
};

// Auth routes
app.post('/api/auth/signup', (req: Request, res: Response) => {
  const { username, password } = req.body;
  try {
    const result = signup(username, password);
    res.json(result);
  } catch (err: any) {
    if (err.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Username already exists' });
    } else {
      res.status(500).json({ error: 'Failed to sign up' });
    }
  }
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { username, password } = req.body;
  const result = login(username, password);
  if (result) {
    res.json(result);
  } else {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

// Session routes
app.get('/api/sessions', authenticate, (req: any, res: Response) => {
  const sessions = db.prepare('SELECT * FROM sessions WHERE user_id = ? ORDER BY updated_at DESC').all(req.user.id);
  res.json(sessions);
});

app.post('/api/sessions', authenticate, (req: any, res: Response) => {
  const { title } = req.body;
  const stmt = db.prepare('INSERT INTO sessions (user_id, title) VALUES (?, ?)');
  const info = stmt.run(req.user.id, title || 'New Chat');
  res.json({ id: info.lastInsertRowid, title: title || 'New Chat' });
});

app.patch('/api/sessions/:id', authenticate, (req: any, res: Response) => {
  const { title } = req.body;
  const result = db.prepare('UPDATE sessions SET title = ? WHERE id = ? AND user_id = ?').run(title, req.params.id, req.user.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Session not found' });
  res.json({ success: true });
});

app.get('/api/sessions/:id', authenticate, (req: any, res: Response) => {
  const session = db.prepare('SELECT * FROM sessions WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  const messages = db.prepare('SELECT role, content FROM messages WHERE session_id = ? ORDER BY created_at ASC').all(req.params.id);
  res.json({ ...session, messages });
});

app.post('/api/sessions/:id/messages', authenticate, (req: any, res: Response) => {
  const { role, content } = req.body;
  const session = db.prepare('SELECT id FROM sessions WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  const stmt = db.prepare('INSERT INTO messages (session_id, role, content) VALUES (?, ?, ?)');
  stmt.run(req.params.id, role, content);
  
  db.prepare('UPDATE sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.params.id);
  
  res.json({ success: true });
});

// Delete session
app.delete('/api/sessions/:id', authenticate, (req: any, res: Response) => {
  const result = db.prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Session not found' });
  res.json({ success: true });
});

// Search sessions
app.get('/api/search', authenticate, (req: any, res: Response) => {
  const { q } = req.query;
  const sessions = db.prepare(`
    SELECT DISTINCT s.* FROM sessions s
    LEFT JOIN messages m ON s.id = m.session_id
    WHERE s.user_id = ? AND (s.title LIKE ? OR m.content LIKE ?)
    ORDER BY s.updated_at DESC
  `).all(req.user.id, `%${q}%`, `%${q}%`);
  res.json(sessions);
});

// Chat endpoint (proxied to Ollama)
app.post('/api/chat', async (req: any, res: Response) => {
  const { messages, model, sessionId } = req.body;
  try {
    const response = await ollama.chat({
      model: model || 'qwen2.5-coder:7b',
      messages,
      stream: true,
    });

    res.setHeader('Content-Type', 'text/plain');
    res.setHeader('Transfer-Encoding', 'chunked');

    let assistantContent = '';
    for await (const part of response) {
      assistantContent += part.message.content;
      res.write(JSON.stringify(part) + '\n');
    }

    // If sessionId is provided and user is authenticated, save the message
    // Note: We might want to save user message too, but for simplicity let's assume it's done via /api/sessions/:id/messages
    // or we can handle it here if we pass more info.

    res.end();
  } catch (error) {
    console.error('Error calling Ollama:', error);
    res.status(500).json({ error: 'Failed to connect to Ollama' });
  }
});

// Models list endpoint
app.get('/api/models', async (req: Request, res: Response) => {
  try {
    const list = await ollama.list();
    res.json(list.models);
  } catch (error) {
    console.error('Error listing models:', error);
    res.status(500).json({ error: 'Failed to fetch models from Ollama' });
  }
});

// Serve Angular static files
const distPath = path.join(__dirname, '../dist/local-llm-chat-demo/browser');
app.use(express.static(distPath));

// Fallback to index.html for Angular routing
app.get(/^(?!\/api).+/, (req: Request, res: Response) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://0.0.0.0:${PORT}`);
  console.log(`Proxying /api to ${OLLAMA_HOST}`);
});
