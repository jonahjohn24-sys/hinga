import { createServer } from "https";
import { parse } from "url";
import { readFileSync } from "fs";
import next from "next";

const dev = false;
const hostname = "0.0.0.0";
const port = 3000;

const app = next({
  dev,
  hostname,
  port,
});

const handle = app.getRequestHandler();

const httpsOptions = {
  key: readFileSync("./192.168.254.111-key.pem"),
  cert: readFileSync("./192.168.254.111.pem"),
};

await app.prepare();

createServer(httpsOptions, async (req, res) => {
  try {
    const parsedUrl = parse(req.url, true);
    await handle(req, res, parsedUrl);
  } catch (err) {
    console.error("Error occurred handling", req.url, err);
    res.statusCode = 500;
    res.end("Internal server error");
  }
}).listen(port, hostname, () => {
  console.log(
    `> Hinga HTTPS ready at https://192.168.254.111:${port}`
  );
});