const { Notification } = require('../models');

let ioRef = null;

function setSocketIO(io) {
  ioRef = io;
}

/**
 * Persist notification and optionally push via Socket.IO to user's room.
 */
async function notifyUser(userId, { title, body, type = 'info', meta = {} }) {
  const doc = await Notification.create({
    userId,
    title,
    body,
    type,
    meta,
  });
  if (ioRef) {
    ioRef.to(`user:${String(userId)}`).emit('notification', {
      id: doc.id,
      title: doc.title,
      body: doc.body,
      type: doc.type,
      createdAt: doc.createdAt,
      meta: doc.meta,
    });
  }
  return doc;
}

async function notifyUsers(userIds, payload) {
  const results = [];
  for (const id of userIds) {
    results.push(await notifyUser(id, payload));
  }
  return results;
}

module.exports = { setSocketIO, notifyUser, notifyUsers };
