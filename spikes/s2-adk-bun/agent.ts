// Spike S2 (throwaway): run a minimal Google ADK agent on Bun.
// Key comes from the environment (.env at repo root, loaded with `bun --env-file`);
// the value is never printed or written anywhere.
import { Gemini, InMemoryRunner, LlmAgent } from "@google/adk";

const apiKey = process.env.GOOGLE_AI_STUDIO_API_KEY;

// Import + construction check works without a key: proves ADK loads on Bun.
const agent = new LlmAgent({
  name: "s2_probe",
  model: new Gemini({ model: "gemini-2.5-flash", apiKey: apiKey ?? "missing" }),
  instruction: "Reply with exactly: pong",
});
const runner = new InMemoryRunner({ agent, appName: "s2" });
console.log(`[S2] ADK loaded on bun ${Bun.version}; agent=${agent.name}`);

if (!apiKey) {
  console.log("[S2] NOT RUN: GOOGLE_AI_STUDIO_API_KEY is not set (no model call made).");
  process.exit(2);
}

try {
  let text = "";
  for await (const event of runner.runEphemeral({
    userId: "spike",
    newMessage: { role: "user", parts: [{ text: "ping" }] },
  })) {
    for (const part of event.content?.parts ?? []) text += part.text ?? "";
  }
  console.log(`[S2] PASS: model replied (${text.trim().slice(0, 40)})`);
} catch (error) {
  console.error(`[S2] FAIL: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
