const jwt = require("jsonwebtoken");
const Redis = require("ioredis");
const { Server } = require("socket.io");
const { connection } = require("../queues/friend_ReuestQueue");

const FRIEND_REQUEST_CHANNEL = "friend-request-notifications";

function initializeSocket(httpServer) {
    const io = new Server(httpServer, {
        cors: {
            origin: "*",
            methods: ["GET", "POST"],
        },
    });

    io.use((socket, next) => {
        const token =
            socket.handshake.auth?.token ||
            socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, "");

        if (!token) {
            return next(new Error("Access token is required"));
        }

        try {
            socket.user = jwt.verify(token, process.env.JWT_SECRET);
            return next();
        } catch (error) {
            return next(new Error("Invalid or expired token"));
        }
    });

    io.on("connection", (socket) => {
        socket.join(`user:${socket.user.id}`);
    });

    const subscriber = new Redis(connection);
    subscriber.subscribe(FRIEND_REQUEST_CHANNEL);
    subscriber.on("message", (channel, message) => {
        if (channel !== FRIEND_REQUEST_CHANNEL) return;

        try {
            const notification = JSON.parse(message);
            io.to(`user:${notification.receiverId}`).emit(
                "friend-request-notification",
                notification
            );
        } catch (error) {
            // Invalid pub/sub messages are ignored and do not affect socket clients.
        }
    });

    return { io, subscriber };
}

module.exports = {
    initializeSocket,
    FRIEND_REQUEST_CHANNEL,
};
