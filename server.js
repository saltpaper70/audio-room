const http = require("http");
const fs = require("fs");
const WebSocket = require("ws");

const ADMIN_SECRET = "ADMIN123"; // change later

let room = null;
let clients = new Set();

const server = http.createServer((req, res) => {
  fs.readFile("index.html", (err, data) => {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(data);
  });
});

const wss = new WebSocket.Server({ server });

wss.on("connection", ws => {
  ws.id = Math.random().toString(36).slice(2);
  clients.add(ws);

  ws.on("message", msg => {
    const data = JSON.parse(msg);

    if (data.type === "ADMIN_AUTH") {
      if (data.secret === ADMIN_SECRET) {
        ws.send(JSON.stringify({ type: "ADMIN_OK" }));
      }
    }

    if (data.type === "CREATE_ROOM") {
      room = {
        name: data.name,
        password: data.password,
        maxUsers: data.maxUsers,
        users: 0
      };
      broadcast({ type: "ROOM_CREATED" });
    }

    if (data.type === "JOIN_ROOM") {
      if (!room) return;

      if (room.password && room.password !== data.password) return;
      if (room.users >= room.maxUsers) return;

      room.users++;
      ws.send(JSON.stringify({
        type: "JOINED",
        name: room.name,
        count: room.users,
        maxUsers: room.maxUsers
      }));
      broadcast({ type: "USER_COUNT", count: room.users, maxUsers: room.maxUsers });
    }

    if (data.type === "SIGNAL") {
      broadcast({ type: "SIGNAL", payload: data.payload }, ws);
    }
  });

  ws.on("close", () => {
    clients.delete(ws);
    if (room && room.users > 0) {
      room.users--;
      broadcast({ type: "USER_COUNT", count: room.users, maxUsers: room.maxUsers });
    }
  });
});

function broadcast(msg, except) {
  for (const c of clients) {
    if (c !== except && c.readyState === WebSocket.OPEN) {
      c.send(JSON.stringify(msg));
    }
  }
}

server.listen(process.env.PORT || 3000);
