## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10T10:15:30Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | apps/web/test/image-drawer.test.tsx > test for `submitPixabaySearch`; traceability.json > FR1.2, NFR1 | The regression test only calls the helper `submitPixabaySearch` with a fake event and checks that preventDefault, stopPropagation and search are each called once. It does not render `PixabayPanel` inside a parent form, and it does not check that the parent's `onSubmit` is not called. If someone changes the form's `onSubmit` back to the old inline handler, the test still passes, so the Portal-bubbling regression is not actually protected. The code fix itself is sound: React synthetic events bubble through a Portal along the React tree, and `stopPropagation` on the child form stops them reaching the category form. Only the DOM-level default submit is already isolated. | Add one test that renders `ImageDrawerBody` or `PixabayPanel` inside a parent `<form onSubmit={spy}>`, submits the search form, and asserts that the spy is not called. Or reword FR1.2 and NFR1 in traceability.json so they say only that the helper is tested. | New |
| R-02 | Minor | apps/web/src/routes/_staff.m4.tsx > `onEditCategory`, `onAddCategory`, `deleteCategory`; aidlc/spaces/default/intents/261210-category-edit-form/construction/code-generation/code-summary.md > "Test đã viết nhưng chưa chạy" | The state logic for opening and closing the form (create, edit, Cancel, save success, save failure, deleting the category being edited, switching from A to B and dropping A's changes) has no automated test. I traced it by reading and it is correct: `resetCategoryForm` closes the form only after `done`, a save failure keeps the form and its data, and the image-failure branch keeps editing mode. The summary itself says this part is covered only by a manual checklist that has not been run. FR1.3, FR3.4 and FR3.5 point at the route file, which is a statement of where the logic lives, not evidence that it was verified. | Run the manual checklist in unit-test-instructions.md before approval and record the result. Or extract the form-state logic into a small reducer or hook that can be tested. | New |
| R-03 | Minor | apps/web/src/routes/_staff.m4.tsx > `onEditCategory` | Clicking Edit on category B while the form for A holds unsaved changes silently discards A's changes. The summary records this as intended. The Cancel path has no confirmation either. | Accept this explicitly at the gate, or add an unsaved-changes confirmation. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261210-category-edit-form/construction/code-generation/code-summary.md > "Chưa chạy app thật" | The fix has not been confirmed in the real browser, where Portal behaviour is the key factor. A static render test cannot show it. | Do one manual run on M4 and M6 with a Pixabay search and confirm that the form does not save or reset. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `bun test apps/web/test/image-drawer.test.tsx apps/web/test/menu-admin-tabs.test.tsx apps/web/test/m4.test.tsx apps/web/test/m6.test.tsx` | 48 pass, 0 fail, 213 expect() calls | Matches code-summary.md. M6 is covered by the same shared `PixabayPanel`, since `submitPixabaySearch` is a single shared handler. |
| `git diff -- apps/web/src` | Reviewed: image-drawer.tsx, menu-admin-view.tsx and _staff.m4.tsx match what code-summary.md and traceability.json claim | The traceability targets exist and do what is claimed, apart from the test-strength gap in the Major finding. |

### Summary

The root-cause fix is sound, and the form open/close logic in the route is correct as traced by reading. The one gap is that the regression test checks the helper in isolation, not the parent-form bubbling that caused the bug, and the form state transitions have no automated test. I rate that Major and not Critical, so I give READY with one Major and three Minor findings for the human to weigh.
