const http = require("http");
const fs = require("fs");
const path = require("path");
const { Server } = require("socket.io");

function serveStatic(req, res) {
    if (req.url === "/health") {
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end("Server is online");
        return;
    }

    let filePath = path.join(
        __dirname,
        req.url === "/" ? "index.html" : req.url,
    );
    const ext = path.extname(filePath);
    const mimeTypes = {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".gif": "image/gif",
        ".svg": "image/svg+xml",
    };

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end("Not found");
            return;
        }
        res.writeHead(200, {
            "Content-Type": mimeTypes[ext] || "application/octet-stream",
        });
        res.end(data);
    });
}

const server = http.createServer(serveStatic);

const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"],
    },
});

let rooms = {};
const ADMIN_PASSWORD = "Sb226698*";

io.on("connection", (socket) => {
    const origin = socket.handshake.headers.origin || "Local/Unknown";

    socket.on("admin-login", (pass) => {
        if (pass === ADMIN_PASSWORD) {
            socket.join("admin-group");
            socket.emit("admin-confirmed", rooms);
            console.log("Admin logged in from:", origin);
        } else {
            socket.emit("admin-denied");
        }
    });

    socket.on("admin-kick", (targetId) => {
        if (!socket.rooms.has("admin-group")) return;
        const target = io.sockets.sockets.get(targetId);
        if (target) {
            target.disconnect();
            io.to("admin-group").emit("admin-update", rooms);
        }
    });

    socket.on("admin-set-resource", (data) => {
        if (!socket.rooms.has("admin-group")) return;
        const { targetId, type, amount } = data;

        for (let roomId in rooms) {
            if (rooms[roomId][targetId] !== undefined) {
                rooms[roomId][targetId][type] = amount;
            }
        }

        const target = io.sockets.sockets.get(targetId);
        if (target) {
            target.emit("player:set_resource", { type, amount });
        }

        io.to("admin-group").emit("admin-update", rooms);
    });

    // Teleport a player to a new world position
    socket.on("admin-teleport", (data) => {
        if (!socket.rooms.has("admin-group")) return;
        const { targetId, x, y } = data;

        // Update stored position in rooms
        for (let roomId in rooms) {
            if (rooms[roomId][targetId] !== undefined) {
                rooms[roomId][targetId].x = x;
                rooms[roomId][targetId].y = y;
            }
        }

        // Send teleport event directly to the target player's socket
        const target = io.sockets.sockets.get(targetId);
        if (target) {
            target.emit("player:teleport", { x, y });
        }

        io.to("admin-group").emit("admin-update", rooms);
    });

    socket.on("admin-announce", (msg) => {
        if (!socket.rooms.has("admin-group")) return;
        io.emit("game:announcement", msg);
    });

    socket.on("room:join", (data) => {
        const { roomId, playerName } = data;
        socket.join(roomId);
        if (!rooms[roomId]) rooms[roomId] = {};
        rooms[roomId][socket.id] = {
            name: playerName || "Player",
            origin: origin,
            x: 0,
            y: 0,
            hp: 100,
            moving: false,
            dir: "down",
            swinging: false,
            wood: 0,
            money: 0,
            leaves: 0,
            gel: 0,
            stone: 0,
            crystals: 0,
        };
        socket.emit("room:joined", { room: { id: roomId } });
        io.to("admin-group").emit("admin-update", rooms);
    });

    socket.on("game:event", (data) => {
        const { roomId, payload } = data;
        if (rooms[roomId] && rooms[roomId][socket.id]) {
            rooms[roomId][socket.id] = {
                ...rooms[roomId][socket.id],
                ...payload,
            };
            socket
                .to(roomId)
                .emit("game:event", { senderId: socket.id, payload });
            io.to("admin-group").emit("admin-update", rooms);
        }
    });

    socket.on("disconnecting", () => {
        socket.rooms.forEach((roomId) => {
            if (rooms[roomId] && rooms[roomId][socket.id]) {
                delete rooms[roomId][socket.id];
                io.to(roomId).emit("room:player_left", {
                    player: { id: socket.id },
                });
                if (Object.keys(rooms[roomId]).length === 0)
                    delete rooms[roomId];
            }
        });
        io.to("admin-group").emit("admin-update", rooms);
    });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
