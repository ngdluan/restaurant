// bun run reset-password <username> — BR2.3. Reads the new password without echo; revokes all sessions.
import { ResetPasswordError, resetPassword } from "@app/core/demo-setup/reset-password";
import { openDatabase } from "@app/db";
import { databasePath, fail } from "./lib/env.ts";

async function readHidden(label: string): Promise<string> {
  process.stdout.write(label);
  const stdin = process.stdin;
  if (!stdin.isTTY) {
    // Piped input: first line.
    for await (const chunk of stdin) return String(chunk).split(/\r?\n/)[0] ?? "";
    return "";
  }
  return new Promise((resolvePromise) => {
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    const onData = (buf: Buffer) => {
      for (const ch of buf.toString("utf8")) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          resolvePromise(value);
          return;
        }
        if (ch === "\u0003") {
          stdin.setRawMode(false);
          process.exit(130);
        }
        if (ch === "\u007f") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const username = process.argv[2];
if (!username) fail("usage: bun run reset-password <username>");

const first = await readHidden("New password: ");
const second = process.stdin.isTTY ? await readHidden("Repeat password: ") : first;
if (first !== second) fail("passwords do not match");

const database = openDatabase(databasePath(), { migrate: false });
try {
  const revoked = await resetPassword(database, username, first);
  console.log(`reset-password: updated ${username}; revoked ${revoked} sign-in session(s)`);
} catch (error) {
  fail(
    error instanceof ResetPasswordError
      ? error.message
      : `reset failed: ${error instanceof Error ? error.message : String(error)}`,
  );
} finally {
  database.close();
}
