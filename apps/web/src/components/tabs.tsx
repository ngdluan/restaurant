import { cn } from "@app/ui";
import * as React from "react";

// Small hand-written tabs (no extra dependency), following the WAI-ARIA tabs pattern: a tablist of buttons with
// roving focus (arrow keys, Home, End) and one panel per tab. Controlled: the parent owns the selected value.
// Usage: <Tabs idPrefix="m4" value onValueChange tabs={[{ value, label, testId }]}>{panels as <TabPanel/>}</Tabs>

export interface TabDef {
  value: string;
  label: string;
  testId?: string;
}

interface TabsContextValue {
  idPrefix: string;
  value: string;
  tabs: TabDef[];
  label: string;
  onValueChange: (value: string) => void;
  /** Called by the tab list when a key moved the selection, so focus follows into the new panel. */
  requestFocus: () => void;
}

const TabsContext = React.createContext<TabsContextValue | null>(null);
const PanelContext = React.createContext<boolean>(false);

type TabsProps = {
  idPrefix: string;
  value: string;
  onValueChange: (value: string) => void;
  tabs: TabDef[];
  /** Accessible name of the tab list. */
  label: string;
  children: React.ReactNode;
  className?: string;
};

function Tabs({ idPrefix, value, onValueChange, tabs, label, children, className }: TabsProps) {
  const focusPending = React.useRef(false);

  // The tab buttons live inside the panel, so a new panel builds new buttons: focus the selected one afterwards.
  React.useEffect(() => {
    if (!focusPending.current) return;
    focusPending.current = false;
    document.getElementById(`${idPrefix}-tab-${value}`)?.focus();
  }, [idPrefix, value]);

  const ctx = React.useMemo<TabsContextValue>(
    () => ({
      idPrefix,
      value,
      tabs,
      label,
      onValueChange,
      requestFocus: () => {
        focusPending.current = true;
      },
    }),
    [idPrefix, value, tabs, label, onValueChange],
  );

  return (
    <TabsContext.Provider value={ctx}>
      <div className={cn("flex flex-col gap-3", className)} data-slot="tabs">
        {children}
      </div>
    </TabsContext.Provider>
  );
}

/**
 * The tab buttons. Put it in the toolbar row of each panel; it only renders inside the selected panel, so the page
 * always holds exactly one tablist.
 */
function TabList({ className }: { className?: string }) {
  const ctx = React.useContext(TabsContext);
  const active = React.useContext(PanelContext);
  if (!ctx) throw new Error("TabList must be used inside <Tabs>");
  if (!active) return null;
  const { idPrefix, value, tabs, label, onValueChange, requestFocus } = ctx;

  function onKeyDown(event: React.KeyboardEvent) {
    const at = tabs.findIndex((t) => t.value === value);
    let next = at;
    if (event.key === "ArrowRight") next = (at + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (at - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    const target = tabs[next];
    if (!target) return;
    requestFocus();
    onValueChange(target.value);
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn("inline-flex w-fit gap-1 rounded-lg bg-muted p-1", className)}
    >
      {tabs.map((tab) => {
        const selected = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${tab.value}`}
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${tab.value}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onValueChange(tab.value)}
            data-testid={tab.testId}
            className={cn(
              "min-h-11 rounded-md px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
              selected ? "bg-background text-foreground shadow-sm" : "text-slate-600 hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

/** The panel of one tab. Every panel stays in the page and the inactive ones are `hidden`, so state inside them is kept. */
function TabPanel({ value, className, children, ...props }: { value: string } & React.ComponentProps<"div">) {
  const ctx = React.useContext(TabsContext);
  if (!ctx) throw new Error("TabPanel must be used inside <Tabs>");
  const active = ctx.value === value;
  return (
    <div
      role="tabpanel"
      id={`${ctx.idPrefix}-panel-${value}`}
      aria-labelledby={`${ctx.idPrefix}-tab-${value}`}
      hidden={!active}
      className={className}
      {...props}
    >
      <PanelContext.Provider value={active}>{children}</PanelContext.Provider>
    </div>
  );
}

export { TabList, TabPanel, Tabs };
