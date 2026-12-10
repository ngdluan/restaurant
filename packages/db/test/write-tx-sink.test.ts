import { afterEach, describe, expect, test } from "bun:test";
import type { DomainEvent } from "@app/contracts";
import { type AppDatabase, openDatabase, schema } from "../src/index.ts";

const dbs: AppDatabase[] = [];
function open(): AppDatabase {
  const db = openDatabase(":memory:", { migrate: true });
  dbs.push(db);
  return db;
}
afterEach(() => {
  for (const db of dbs.splice(0)) db.close();
});

const event: DomainEvent = {
  type: "dish.availability_changed",
  channels: ["staff"],
  data: { dishId: "d", soldOut: true, hidden: false },
};
const throwing = () => {
  throw new Error("bus down");
};

describe("U3 writeTx with a throwing event sink (reliability-design.md section 2)", () => {
  test("the commit stands and the result is returned even though the sink throws", () => {
    const db = open();
    db.setEventSink(throwing);
    const result = db.writeTx((tx) => {
      tx.db
        .insert(schema.category)
        .values({ categoryId: "c1", name: "Mains", nameKey: "mains", sortOrder: 1 })
        .run();
      tx.events.push(event);
      return "done";
    });
    expect(result).toBe("done");
    expect(db.sqlite.query("SELECT count(*) AS n FROM category").get()).toEqual({ n: 1 });
  });

  test("afterCommit side effects still run after a throwing sink", () => {
    const db = open();
    db.setEventSink(throwing);
    const ran: string[] = [];
    db.writeTx((tx) => {
      tx.events.push(event);
      tx.afterCommit.push(() => ran.push("delete old file"));
    });
    expect(ran).toEqual(["delete old file"]);
  });

  test("onError hears the error and the events that were not delivered", () => {
    const db = open();
    const heard: { message: string; events: number }[] = [];
    db.setEventSink(throwing, (error, events) =>
      heard.push({ message: (error as Error).message, events: events.length }),
    );
    db.writeTx((tx) => {
      tx.events.push(event, event);
    });
    expect(heard).toEqual([{ message: "bus down", events: 2 }]);
  });

  test("an onError that throws does not break writeTx either", () => {
    const db = open();
    db.setEventSink(throwing, throwing);
    const ran: number[] = [];
    expect(() =>
      db.writeTx((tx) => {
        tx.events.push(event);
        tx.afterCommit.push(() => ran.push(1));
      }),
    ).not.toThrow();
    expect(ran).toEqual([1]);
  });

  test("setEventSink(null) clears the handler: a later sink without onError does not call the old one", () => {
    const db = open();
    let heard = 0;
    db.setEventSink(throwing, () => {
      heard++;
    });
    db.setEventSink(null);
    db.setEventSink(throwing);
    db.writeTx((tx) => {
      tx.events.push(event);
    });
    expect(heard).toBe(0);
  });

  test("a failure INSIDE the transaction still rolls back and throws, and delivers nothing", () => {
    const db = open();
    const delivered: DomainEvent[][] = [];
    db.setEventSink((events) => delivered.push(events));
    expect(() =>
      db.writeTx((tx) => {
        tx.events.push(event);
        throw new Error("business failure");
      }),
    ).toThrow("business failure");
    expect(delivered).toEqual([]);
  });

  test("a healthy sink gets the events once, after the commit", () => {
    const db = open();
    const delivered: DomainEvent[][] = [];
    db.setEventSink((events) => delivered.push(events));
    db.writeTx((tx) => {
      tx.events.push(event);
    });
    expect(delivered).toEqual([[event]]);
  });
});
