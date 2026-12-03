import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backendDirectory = path.join(rootDirectory, "backend");
const frontendDirectory = path.join(rootDirectory, "frontend");
const require = createRequire(import.meta.url);
const viteEntry = path.resolve(path.dirname(require.resolve("vite")), "..", "..", "bin", "vite.js");

const services = [
  {
    name: "API",
    args: [path.join(backendDirectory, "src", "server.js")],
    cwd: backendDirectory,
    env: { ...process.env, PORT: "3001" },
  },
  {
    name: "Frontend",
    args: [viteEntry, "--host", "127.0.0.1", "--port", "5173", "--strictPort"],
    cwd: frontendDirectory,
    env: process.env,
  },
];

const children = [];
let stopping = false;

function stop(exitCode) {
  if (stopping) {
    return;
  }

  stopping = true;
  process.exitCode = exitCode;
  for (const child of children) {
    if (child.exitCode === null) {
      child.kill();
    }
  }
}

for (const service of services) {
  const child = spawn(process.execPath, service.args, {
    cwd: service.cwd,
    env: service.env,
    stdio: "inherit",
  });
  children.push(child);

  child.on("error", (error) => {
    console.error(`${service.name} failed to start: ${error.message}`);
    stop(1);
  });

  child.on("exit", (code, signal) => {
    if (!stopping) {
      console.error(`${service.name} exited unexpectedly (${signal || code}).`);
      stop(code || 1);
    }
  });
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
