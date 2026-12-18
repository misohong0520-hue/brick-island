import { once } from "node:events";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { createApp } from "./app.js";
import { openDatabase } from "./database.js";
import { serverConfig } from "./config.js";

const envFile = new URL("../.env", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);
const { port, directory, auth } = await serverConfig(process.env);

// Reserve the loopback port before opening the single-process PGlite directory.
const server = createServer();
server.listen(port, "127.0.0.1");
await once(server, "listening");

const starting = openDatabase(directory);
const ready = starting.then(({ prisma }) => createApp(prisma, auth));
server.on("request", (req, res) => {
  ready.then(
    (app) => app(req, res),
    () => res.writeHead(503).end(),
  );
});
await ready;
console.log("Brick Island API listening at http://127.0.0.1:" + port);

function shutdown() {
  server.close(async () => {
    const db = await starting;
    await db.close();
  });
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
