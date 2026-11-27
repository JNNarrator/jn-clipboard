#!/usr/bin/env node
/**
 * 内嵌构建去 Service Worker。
 *
 * JNClub 那边整个站点已经有一个 SW，本页又在它的 scope 里；再来一个嵌套 SW
 * 只会在发版后供出旧资源（本仓库就栽过一次「SW 缓存 API 导致同步游标卡死」）。
 * 运行期也已跳过注册（?embed=1），这里干脆把产物里的 sw.js 删掉，双保险。
 */
import { rmSync } from "node:fs";

rmSync("dist/pwa/sw.js", { force: true });
console.log("[strip-embed-sw] 已移除 dist/pwa/sw.js（内嵌构建不注册 SW）");
