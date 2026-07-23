/**
 * 聚合管道总入口：顺序运行三个数据源抓取脚本。
 * 单个失败不中断后续脚本，最后打印摘要。
 * 用法：npm run aggregate
 */

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));

const STEPS = [
  { name: "exwind 蓝帖/热修", script: "fetch-exwind.mjs" },
  { name: "NGA 刀锋山精华帖", script: "fetch-nga.mjs" },
  { name: "B站 UP 主视频", script: "fetch-bilibili.mjs" },
];

function runStep(script) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(DIR, script)], {
      stdio: "inherit",
    });
    child.on("error", (err) => {
      console.error(`[run-all] 启动 ${script} 失败：${err.message}`);
      resolve(1);
    });
    child.on("close", (code) => resolve(code ?? 1));
  });
}

async function main() {
  console.log("========== 资讯聚合管道开始 ==========");
  const results = [];
  for (const step of STEPS) {
    console.log(`\n----- ${step.name}（${step.script}）-----`);
    const code = await runStep(step.script);
    results.push({ name: step.name, ok: code === 0 });
  }

  console.log("\n========== 聚合摘要 ==========");
  for (const r of results) {
    console.log(`${r.ok ? "✅ 成功" : "❌ 失败（已保留原数据）"}  ${r.name}`);
  }
  const failCount = results.filter((r) => !r.ok).length;
  console.log(
    failCount === 0
      ? "全部数据源抓取成功。"
      : `${failCount} 个数据源失败，详见上方日志；失败源的旧数据保持不变。`
  );
}

main().catch((err) => {
  console.error(`[run-all] 未预期错误：${err.message}`);
  process.exitCode = 1;
});
