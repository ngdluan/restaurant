import { describe, expect, it } from "vitest";
import { createDatabase } from "../../apps/api/src/db";

describe("schema and migrations", () => {
  it("creates all nine tables", () => {
    const { sqlite } = createDatabase();
    const row = sqlite
      .query(
        "SELECT count(*) AS count FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%'",
      )
      .get() as { count: number };
    expect(row.count).toBe(9);
    sqlite.close();
  });
  it("rejects a session for an unknown table", () => {
    const { sqlite } = createDatabase();
    expect(() =>
      sqlite
        .query("INSERT INTO sessions VALUES ('s', 'missing', '1-A', 'open')")
        .run(),
    ).toThrow();
    sqlite.close();
  });
});
