import "dotenv/config";
import { createApp } from "./app.js";
import { initializeDatabase } from "./bootstrap.js";

await initializeDatabase();

const port = Number(process.env.PORT) || 3001;
const app = createApp();
app.listen(port, () => {
  console.log(`Famebrain Store API listening on port ${port}.`);
});
