#!/usr/bin/env node
/**
 * 从 Rust 的 seed_defaults / CHANGED_DEFAULTS 生成 src/web/default-settings.json。
 *
 * 为什么要有这一步：网页端构建要读「首次启动默认设置」，语义来源是 Rust；
 * 但 JNClub 里的网页端镜像只带前端源码（没有 src-tauri），直接解析 Rust 会失败。
 * 落成 JSON 后两边都能构建，Rust 仍是唯一语义来源 —— 改了 database.rs 就重跑本脚本。
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const rustPath = `${root}src-tauri/src/database.rs`;
if (!existsSync(rustPath)) {
  console.error(
    "[gen:defaults] 未找到 src-tauri/src/database.rs —— 这是 JNClub 里的网页端镜像，" +
      "默认设置由上游 jn-clipboard 仓库生成；请到上游运行本脚本后重新同步镜像。",
  );
  process.exit(1);
}
const rust = readFileSync(rustPath, "utf8");

const pairs = [
  ...[
    ...rust.matchAll(
      /INSERT OR IGNORE INTO settings \(key, value\) VALUES \('([^']+)', '([^']*)'\)/g,
    ),
  ].map((m) => [m[1], m[2]]),
  // CHANGED_DEFAULTS: ("key", "new installs", "existing installs").
  ...[...rust.matchAll(/\("([a-z0-9_.]+)", "([^"]*)", "[^"]*"\),/g)].map((m) => [m[1], m[2]]),
];

if (pairs.length === 0) {
  console.error("[gen:defaults] 没从 database.rs 解析到任何默认设置，检查正则是否被改坏");
  process.exit(1);
}

const target = `${root}src/web/default-settings.json`;
writeFileSync(target, `${JSON.stringify(Object.fromEntries(pairs), null, 2)}\n`);
console.log(`[gen:defaults] ${pairs.length} 条默认设置 -> src/web/default-settings.json`);
