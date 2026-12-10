import type { Actor } from "@app/contracts";
import type { Clock, Core } from "@app/core";
import type { AppDatabase, Db } from "@app/db";
import type { AppConfig } from "../config.ts";
import type { Realtime } from "../realtime/index.ts";
import type { Logger } from "./logger.ts";
import type { RateLimiter } from "./rate-limit.ts";

/** Everything the ApiLayer needs; built once by createServer (or by tests). */
export interface ApiServices {
  database: AppDatabase;
  clock: Clock;
  config: AppConfig;
  logger: Logger;
  core: Core;
  realtime: Realtime;
  /** U4: in-memory write ceiling per device or account (NFR6.26). */
  rateLimiter: RateLimiter;
  staffAccess: {
    authenticate(token: string | undefined, db?: Db): Actor & { kind: "staff" };
  };
  tableSessions: {
    authenticateDevice(token: string | undefined, db?: Db): Actor & { kind: "device" };
  };
}
