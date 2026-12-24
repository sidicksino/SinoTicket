/**
 * npm run iphone: builds the app and puts it on your own iPhone, with a free Apple account.
 *
 * A free account has limits. Two of them are dealt with here, and only for the time of the build:
 * - It may not sign push notifications. So the app does not ask for them.
 * - Its signature is good for 7 days. Expo only asks Apple for a new one while the Xcode project names no team.
 *
 * Sentry shows our own lines of code in an error once the build has sent it the map of them. That needs
 * SENTRY_AUTH_TOKEN in .env.local. Without it the build would stop, so then the map is not sent.
 *
 * npm run iphone -- "Name of the iPhone" skips the question which phone to use.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const expo = (...args) => spawnSync("npx", ["expo", ...args], { stdio: "inherit" }).status ?? 1;

const token = process.env.SENTRY_AUTH_TOKEN || (existsSync(".env.local") && /^SENTRY_AUTH_TOKEN=\S/m.test(readFileSync(".env.local", "utf8")));
if (!token) process.env.SENTRY_DISABLE_AUTO_UPLOAD = "true";

if (!existsSync("ios") && expo("prebuild", "--platform", "ios") !== 0) process.exit(1);

const app = readdirSync("ios").find((name) => name.endsWith(".xcodeproj")).replace(".xcodeproj", "");
const rights = `ios/${app}/${app}.entitlements`;
const project = `ios/${app}.xcodeproj/project.pbxproj`;
const change = (file, how) => writeFileSync(file, how(readFileSync(file, "utf8")));

const withoutPush = (text) => text.replace(/\s*<key>aps-environment<\/key>\s*<string>[^<]*<\/string>/g, "");
const withPush = (text) => withoutPush(text).replace(/\s*<\/dict>/, "\n    <key>aps-environment</key>\n    <string>development</string>\n  </dict>");
const withoutTeam = (text) => text.replace(/^\s*"?DEVELOPMENT_TEAM.* = .*;\n/gm, "");

// Ctrl+C stops the build. This goes on, to put the files right again.
process.on("SIGINT", () => {});
const [name] = process.argv.slice(2);
let status = 1;
try {
  change(rights, withoutPush);
  change(project, withoutTeam);
  status = expo("run:ios", "--device", ...(name ? [name] : []), "--configuration", "Release", "--no-bundler");
} finally {
  change(rights, withPush);
  change(project, withoutTeam);
}
if (status !== 0) {
  console.log(`
"the device is locked": the app is on the phone. Unlock it and open the app.
"ApplicationVerificationFailed": a free Apple account allows three apps on an iPhone. Delete one that you installed from this Mac, then try again.`);
}
process.exit(status);
