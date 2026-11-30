const { createServer } = require("http");
const { parse } = require("url");
const next = require("next");
const { Server } = require("socket.io");

const dev = process.env.NODE_ENV !== "production";
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  const io = new Server(server, {
    path: "/ws",
    cors: { origin: "*" },
  });

  io.on("connection", (socket) => {
    socket.on("payment:added", (data) => {
      socket.broadcast.emit("payment:added", data);
    });
    socket.on("payment:updated", (data) => {
      socket.broadcast.emit("payment:updated", data);
    });
    socket.on("payment:deleted", (data) => {
      socket.broadcast.emit("payment:deleted", data);
    });
  });

  const port = process.env.PORT || 3000;
  server.listen(port, () => {
    console.log(`> Ready on http://localhost:${port}`);
  });
});