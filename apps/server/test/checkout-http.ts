// U6 helpers for the HTTP-level checkout tests. Fake data only.
import { advanceOverHttp, type Harness, type ItemView, orderOverHttp, serveOverHttp } from "./helpers.ts";

export interface Staff {
  manager: string;
  kitchen: string;
  waiter: string;
  owner: string;
}

export async function loginAll(h: Harness): Promise<Staff> {
  return {
    manager: await h.login("manager"),
    kitchen: await h.login("kitchen"),
    waiter: await h.login("waiter"),
    owner: await h.login("owner"),
  };
}

export interface Preview {
  total: number;
  fingerprint: string;
  canConfirm: boolean;
  blockedReason: string | null;
  unservedItemIds: string[];
  items: ItemView[];
}

export const previewOf = async (h: Harness, sessionId: string, cookie: string) =>
  (await (await h.call("GET", `/api/sessions/${sessionId}/checkout-preview`, { cookie })).json()) as Preview;

export type Choice = "takeAway" | "cancel" | "wait";

export const confirmOver = (
  h: Harness,
  sessionId: string,
  cookie: string,
  body: Record<string, unknown>,
  key?: string,
) =>
  h.call("POST", `/api/sessions/${sessionId}/checkout`, {
    cookie,
    body,
    ...(key ? { key } : {}),
  });

/**
 * One session with Pho 65 000 Served, Tra Da 10 000 Cooking, Goi Cuon 40 000 New (the AC6.2.1 case).
 * Choose Take away for Tra Da and Cancel for Goi Cuon: total 75 000.
 */
export async function mixedSession(h: Harness, staff: Staff, tableIndex = 0) {
  const { sessionId, code, label } = await h.openSession(tableIndex, staff.manager);
  const guest = (await h.join(code)).cookie;
  const [pho] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
  const [tea] = await orderOverHttp(h, guest, sessionId, [{ dish: 5 }]);
  const [rolls] = await orderOverHttp(h, guest, sessionId, [{ dish: 3 }]);
  if (!pho || !tea || !rolls) throw new Error("no items");
  const servedPho = await serveOverHttp(h, staff.kitchen, staff.waiter, pho);
  const cooking = (await (await advanceOverHttp(h, staff.kitchen, tea)).json()) as ItemView;
  return { sessionId, code, label, guest, pho: servedPho, tea: cooking, rolls };
}

export const decisionsFor = (tea: ItemView, rolls: ItemView) => [
  { orderItemId: tea.orderItemId, choice: "takeAway" as Choice },
  { orderItemId: rolls.orderItemId, choice: "cancel" as Choice },
];
