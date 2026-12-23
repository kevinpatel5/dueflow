import http from 'node:http';
import path from 'node:path';
import { existsSync } from 'node:fs';
import express from 'express';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { config } from './config.js';
import { userFromCookie } from './auth.js';
import { Board } from './models.js';
import { errorHandler, HttpError } from './errors.js';
import authRoutes from './routes/auth.js';
import boardRoutes from './routes/boards.js';

export function createServer() {
  const app = express();
  const server = http.createServer(app);
  // Same origin only: the API and the React build are served together, so no CORS is needed.
  const io = new Server(server, {
    allowRequest: (req, done) => {
      const { origin, host } = req.headers;
      done(null, !origin || !config.isProd || new URL(origin).host === host);
    },
  });

  app.set('trust proxy', config.trustProxy);
  app.use(helmet({
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: config.cookieSecure ? [] : null } },
  }));
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);
  app.use('/api/boards', boardRoutes(io));
  app.use('/api', () => { throw new HttpError(404, 'Route not found'); });

  const dist = path.resolve(import.meta.dirname, '../../client/dist');
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use(errorHandler);

  // Sockets are authenticated with the same cookie, and join only boards the user belongs to.
  io.use(async (socket, next) => {
    socket.data.user = await userFromCookie(socket.request.headers.cookie);
    next(socket.data.user ? undefined : new Error('unauthorized'));
  });
  io.on('connection', (socket) => {
    socket.on('board:join', async (boardId) => {
      for (const room of socket.rooms) if (room.startsWith('board:')) socket.leave(room);
      const allowed = typeof boardId === 'string' && /^[a-f\d]{24}$/i.test(boardId)
        && await Board.exists({ _id: boardId, members: socket.data.user._id });
      if (allowed) socket.join(`board:${boardId}`);
    });
  });

  return { app, server, io };
}
