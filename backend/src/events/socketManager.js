'use strict';

class SocketManager {
  constructor() {
    this.io = null;
    this.userSockets = new Map(); // userId -> Set of socket IDs
  }

  initialize(io) {
    this.io = io;

    io.on('connection', (socket) => {
      console.log(`[Socket] Connected: ${socket.id}`);

      socket.on('authenticate', ({ userId }) => {
        if (!userId) {
          console.warn(`[Socket] Auth failed: No userId provided for socket ${socket.id}`);
          return;
        }
        socket.join(`user:${userId}`);
        if (!this.userSockets.has(userId)) this.userSockets.set(userId, new Set());
        this.userSockets.get(userId).add(socket.id);
        socket.data.userId = userId;
        console.log(`[Socket] User ${userId} authenticated and joined room: user:${userId}`);
        socket.emit('authenticated', { success: true });
      });

      socket.on('disconnect', () => {
        const userId = socket.data.userId;
        if (userId && this.userSockets.has(userId)) {
          this.userSockets.get(userId).delete(socket.id);
          if (this.userSockets.get(userId).size === 0) this.userSockets.delete(userId);
        }
        console.log(`[Socket] Disconnected: ${socket.id} (User: ${userId || 'unknown'})`);
      });
    });
  }

  emitToUser(userId, event, data) {
    if (!this.io) {
      console.error(`[Socket] ERROR: Cannot emit ${event} to ${userId} - IO not initialized`);
      return;
    }
    console.log(`[Socket] Emitting '${event}' to user:${userId}`);
    this.io.to(`user:${userId}`).emit(event, data);
  }

  emitEmailOpened(userId, payload) {
    this.emitToUser(userId, 'email:opened', payload);
  }

  emitLinkClicked(userId, payload) {
    this.emitToUser(userId, 'link:clicked', payload);
  }
}

module.exports = new SocketManager();
