import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const match = html.match(/<script>([\\s\\S]*?)<\\/script>/);
assert.ok(match, "main inline application script exists");
new vm.Script(match[1], { filename: "index.inline.js" });

const contracts = [
  ["signup callback redirect", /signup\\?redirect_to=/],
  ["password recovery callback redirect", /recover\\?redirect_to=/],
  ["email token-hash verification", /authCall\\("verify",\\s*\\{\\s*token_hash:tokenHash,type\\s*\\}/],
  ["implicit recovery token handling", /flow==="recovery"/],
  ["login and signup password visibility", /bindPasswordToggle\\("ap","apToggle"\\)/],
  ["recovery password visibility", /bindPasswordToggle\\("np","npToggle"\\)/],
  ["account password visibility", /bindPasswordToggle\\("pp1","pp1Toggle"\\)/],
  ["callback handling before normal boot", /await handleAuthCallback\\(\\)/],
];
for (const [name, pattern] of contracts) {
  assert.match(html, pattern, `Missing auth regression contract: ${name}`);
}
assert.doesNotMatch(html, /function recoverFromHash\\(/, "legacy hash-only recovery handler must stay removed");
console.log("PASS: inline application JavaScript parses.");
console.log("PASS: signup, email verification, password recovery and password visibility contracts are present.");
