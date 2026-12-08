import { expect, it, vi } from "vitest";

it("applies migrations to the configured database", async () => {
  const previous = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = ":memory:";
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  try {
    await import("../../apps/api/src/migrate");
    expect(log).toHaveBeenCalledWith("Migrations đã được áp dụng.");
  } finally {
    if (previous === undefined) delete process.env.DATABASE_PATH;
    else process.env.DATABASE_PATH = previous;
    log.mockRestore();
  }
});
