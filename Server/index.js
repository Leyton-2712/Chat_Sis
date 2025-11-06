import express from "express";
import logger from "morgan";
import {Server} from "socket.io";
import {createServer} from "node:http";
import dotenv from 'dotenv'
import { createClient } from '@libsql/client';


dotenv.config()
const app = express();
const Port = process.env.PORT || 3001;
const server = createServer(app);
const io = new Server(server);

const db = createClient({
  url: process.env.URL,
  authToken: process.env.DB_TOKEN
});

await db.execute(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT 
  )
`)

io.on("connection", async (socket) => {
  console.log("New client connected", socket.id);

  socket.on("disconnect",() => {
    console.log("Client disconnected");
  });

  socket.on("chat message", async (msg) => {
    let result
    try {
      result = await db.execute({
        sql: 'INSERT INTO messages (content) VALUES (:msg)',
        args: {msg}
      })
    }catch (e){
       console.error(e)
       return
    }
    io.emit('chat message',msg, result.lastInsertRowid.toString())
   });

  if (!socket.recovered) {
    try{
      const results = await db.execute({
        sql : 'SELECT id, content FROM messages WHERE id > ?',
        args: [socket.handshake.auth.serverOffset ?? 0]
      })
      results.rows.forEach(row => {
        socket.emit('chat message', row.content, row.id.toString())
      })
    }catch (e) {

      console.error(e)

    }
  }
});

app.use(logger("dev"));

app.get("/", (req, res) => {
  res.sendFile(process.cwd() + "/client/index.html");
});

server.listen(Port, () => {
  console.log("Server is running on port 3000");
});