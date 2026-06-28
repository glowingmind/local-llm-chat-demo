import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from './db';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

export interface User {
  id: number;
  username: string;
}

export function signup(username: string, password: string): { user: User; token: string } {
  const passwordHash = bcrypt.hashSync(password, 10);
  const stmt = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)');
  const info = stmt.run(username, passwordHash);
  const user = { id: info.lastInsertRowid as number, username };
  const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
  return { user, token };
}

export function login(username: string, password: string): { user: User; token: string } | null {
  const stmt = db.prepare('SELECT id, username, password_hash FROM users WHERE username = ?');
  const userRecord = stmt.get(username) as any;

  if (userRecord && bcrypt.compareSync(password, userRecord.password_hash)) {
    const user = { id: userRecord.id, username: userRecord.username };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
    return { user, token };
  }
  return null;
}

export function verifyToken(token: string): User | null {
  try {
    return jwt.verify(token, JWT_SECRET) as User;
  } catch {
    return null;
  }
}
