import { createApp } from "../backend/src/app.js";
import { initializeDatabase } from "../backend/src/bootstrap.js";

let app;
let initialization;

async function getApp() {
  if (!initialization) {
    initialization = initializeDatabase()
      .then(() => {
        app = createApp();
      })
      .catch((error) => {
        initialization = undefined;
        throw error;
      });
  }

  await initialization;
  return app;
}

export default async function handler(req, res) {
  try {
    const expressApp = await getApp();
    return expressApp(req, res);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      return res.status(503).json({ error: "Store API is temporarily unavailable." });
    }
    return undefined;
  }
}
