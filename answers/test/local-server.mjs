import http from "node:http";
import handler from "../api/index.js";
const port = Number(process.env.PORT || 4177);
http.createServer((req, res) => handler(req, res)).listen(port, () => console.log("listening", port));
