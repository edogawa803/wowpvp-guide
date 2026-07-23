// 开发服务器启动包装器
// 作用：把外部传入的 --host 参数转换为 Next.js 识别的 --hostname，
// 其余参数（--port 等）原样透传给 next dev。
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextBin = path.join(projectRoot, "node_modules", "next", "dist", "bin", "next");

const raw = process.argv.slice(2);
const args = [];
for (let i = 0; i < raw.length; i++) {
  const a = raw[i];
  if (a === "--host" || a === "-H") {
    // Next.js 使用 --hostname
    args.push("--hostname", raw[i + 1] ?? "localhost");
    i++;
  } else if (a.startsWith("--host=")) {
    args.push("--hostname", a.slice("--host=".length));
  } else if (a === "--strictPort") {
    // Vite 专有参数，Next 不支持，丢弃（端口占用时 next dev 本身会报错退出）
  } else {
    args.push(a);
  }
}

const child = spawn(process.execPath, [nextBin, "dev", ...args], {
  cwd: projectRoot,
  stdio: "inherit",
  env: process.env,
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
