// Shared test preload (bunfig.toml). Test-only, fake values: never real secrets.
// Always the test value: a developer's .env may define it, and tests must not depend on it.
process.env.SEED_STAFF_PASSWORD = "test-only-password";
process.env.ALLOWED_ORIGINS ??= "http://localhost:3000";
process.env.LOG_LEVEL ??= "error";
process.env.TZ ??= "UTC";
// U8 (NFR15.3): a test never reaches a real AI service, even when the developer's .env holds real keys.
// Bun loads .env before this preload, so the keys are removed here; tests use FakeProvider or a fake fetch.
delete process.env.DEEPSEEK_API_KEY;
delete process.env.GOOGLE_AI_STUDIO_API_KEY;
// Dish-edit redesign (NFR1): likewise for Pixabay; tests use a fake `fetch` and a fake key.
delete process.env.PIXABAY_API_KEY;
