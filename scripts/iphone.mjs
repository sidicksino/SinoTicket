/**
 * npm run iphone: builds the app and puts it on your own iPhone, with a free Apple account.
 *
 * A free account has two limits. Both are dealt with here, and only for the time of the build:
 * - It may not sign push notifications. So the app does not ask for them.
 * - Its signature is good for 7 days. Expo only asks Apple for a new one while the Xcode project names no team.
 *
 * npm run iphone -- "Name of the iPhone" skips the question which phone to use.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const expo = (...args) => spawnSync("npx", ["expo", ...args], { stdio: "inherit" }).status ?? 1;

if (!existsSync("ios") && expo("prebuild", "--platform", "ios") !== 0) process.exit(1);

const app = readdirSync("ios").find((name) => name.endsWith(".xcodeproj")).replace(".xcodeproj", "");
const changes = [
  [`ios/${app}/${app}.entitlements`, /\s*<key>aps-environment<\/key>\s*<string>[^<]*<\/string>/g],
  [`ios/${app}.xcodeproj/project.pbxproj`, /^\s*"?DEVELOPMENT_TEAM.* = .*;\n/gm],
].map(([file, out]) => ({ file, out, before: readFileSync(file, "utf8") }));

// Ctrl+C stops the build. This goes on, to put the files back.
process.on("SIGINT", () => {});
const [name] = process.argv.slice(2);
let status = 1;
try {
  for (const { file, out, before } of changes) writeFileSync(file, before.replace(out, ""));
  status = expo("run:ios", "--device", ...(name ? [name] : []), "--configuration", "Release", "--no-bundler");
} finally {
  for (const { file, before } of changes) writeFileSync(file, before);
}
process.exit(status);
