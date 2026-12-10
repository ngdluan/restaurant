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

const TabsContext = React.createContext<{ idPrefix: string; value: string } | null>(null);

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
  const refs = React.useRef<Map<string, HTMLButtonElement>>(new Map());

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
    onValueChange(target.value);
    refs.current.get(target.value)?.focus();
  }

  return (
    <TabsContext.Provider value={{ idPrefix, value }}>
      <div className={cn("flex flex-col gap-3", className)} data-slot="tabs">
        <div
          role="tablist"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="inline-flex w-fit gap-1 rounded-lg bg-muted p-1"
        >
          {tabs.map((tab) => {
            const selected = tab.value === value;
            return (
              <button
                key={tab.value}
                ref={(el) => {
                  if (el) refs.current.set(tab.value, el);
                  else refs.current.delete(tab.value);
                }}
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
                  selected
                    ? "bg-background text-foreground shadow-sm"
                    : "text-slate-600 hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

/** The panel of one tab. Every panel stays in the page and the inactive ones are `hidden`, so state inside them is kept. */
function TabPanel({ value, className, children, ...props }: { value: string } & React.ComponentProps<"div">) {
  const ctx = React.useContext(TabsContext);
  if (!ctx) throw new Error("TabPanel must be used inside <Tabs>");
  return (
    <div
      role="tabpanel"
      id={`${ctx.idPrefix}-panel-${value}`}
      aria-labelledby={`${ctx.idPrefix}-tab-${value}`}
      hidden={ctx.value !== value}
      className={className}
      {...props}
    >
      {children}
    </div>
  );
}

export { TabPanel, Tabs };
