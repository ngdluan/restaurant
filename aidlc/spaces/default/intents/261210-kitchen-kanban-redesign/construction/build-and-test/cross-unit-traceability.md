# Cross-Unit Traceability — Kitchen Kanban redesign

**Verdict: PASS** — mọi ID đều được cài đặt hoặc có test; không có ID chưa phủ (`uncovered: []`). Công việc không chia Unit (express, zero-Unit); owning stage là `code-generation`.

| ID | Phủ | Đích |
|---|---|---|
| FR1.1 | Có | `apps/web/src/lib/kitchen.ts` |
| FR1.2 | Có | `apps/web/test/kitchen-flat.test.ts` |
| FR1.3 | Có | `apps/web/test/kitchen-flat.test.ts` |
| FR1.4 | Có | `apps/web/test/realtime-merge.test.ts` |
| FR2.1 | Có | `apps/web/src/components/kitchen/StatusIconBadge.tsx` |
| FR2.2 | Có | `apps/web/src/components/kitchen/KitchenItemCard.tsx` |
| FR2.3 | Có | `apps/web/test/kitchen-card.test.tsx` |
| FR2.4 | Có | `apps/web/src/components/kitchen/KitchenItemCard.tsx` |
| FR2.5 | Có | `apps/web/test/kitchen-card.test.tsx` |
| FR2.6 | Có | `apps/web/src/components/kitchen/KitchenItemCard.tsx` |
| FR2.7 | Có | `packages/core/src/menu-catalog/dish-image-urls.ts` |
| FR3.1 | Có | `apps/web/test/u5-merge.test.ts` |
| FR3.2 | Có | `apps/web/src/components/kitchen/KitchenBoard.tsx` |
| FR4.1 | Có | `packages/contracts/src/roles.ts` |
| FR4.2 | Có | `apps/web/test/kitchen-access-view.test.tsx` |
| FR4.3 | Có | `apps/server/test/kitchen-access.test.ts` |
| FR4.4 | Có | `packages/core/test/kitchen-access.test.ts` |
| FR4.5 | Có | `apps/web/test/k1.test.tsx` |
| FR4.6 | Có | `packages/core/src/kitchen-workflow/index.ts` |
| FR4.7 | Có | `apps/web/src/lib/kitchen-access.ts` |
| NFR1 | Có | `apps/server/test/kitchen-sse.test.ts` (không có phép đo 2 giây riêng) |
| NFR2 | Có | `packages/core/test/checkout-decisions-kitchen.test.ts` |
| NFR3 | Có | `apps/server/test/kitchen-access.test.ts` |
| NFR4 | Có | `apps/web/src/components/kitchen/KitchenItemCard.tsx` (chưa kiểm trên trình duyệt thật) |
| NFR5 | Có | `docs/RUNNING-AND-MANUAL-TESTING.md`; lint và typecheck xanh |

| FR5.1 | Có | `apps/web/test/kitchen-commands.test.ts` |
| FR5.2 | Có | `apps/web/src/components/kitchen/KitchenItemCard.tsx` |
| FR5.3 | Có | `apps/web/test/kitchen-card.test.tsx` |
| FR6.1 | Có | `apps/server/test/kitchen-board-rejected.test.ts` |
| FR6.2 | Có | `apps/web/test/k1.test.tsx` |
| FR7.1 | Có | `apps/web/test/kitchen-card.test.tsx` |
| FR7.2 | Có | `packages/core/test/kitchen-stamps.test.ts` |

Nơi các kiểm tra giao diện chạy: DOM emulator, không phải trình duyệt thật.
