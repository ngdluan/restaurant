import { Button, Input } from "@app/ui";
import { Filter, Plus, X } from "lucide-react";
import * as React from "react";
import type { DataTableFilter, DataTableFilterOperator } from "../lib/data-table-search.ts";
import { Popover, PopoverContent, PopoverTrigger } from "./popover.tsx";

const ALL_OPERATORS: DataTableFilterOperator[] = ["exact", "like", "gte", "lte", "between"];

/** A column a user can filter on. `options` turns the value input into a select; `operators` limits the choices. */
type DataTableFilterDefinition = {
  id: string;
  label: string;
  operators?: DataTableFilterOperator[];
  options?: { label: string; value: string }[];
  placeholder?: string;
};

type DataTableFiltersProps = {
  filters: DataTableFilter[];
  definitions: DataTableFilterDefinition[];
  onFiltersChange: (filters: DataTableFilter[]) => void;
  labels: {
    add: string;
    clear: string;
    field: string;
    operator: string;
    value: string;
    valueTo: string;
    apply: string;
    operators: Record<DataTableFilterOperator, string>;
  };
};

/**
 * "Add filter" popover plus the list of active filter chips. Controlled: the parent keeps `filters` and
 * applies them (see `applyTableQuery`). Duplicate filters are ignored; labels are passed in by the caller.
 */
function DataTableFilters({ filters, definitions, onFiltersChange, labels }: DataTableFiltersProps) {
  const uid = React.useId();
  const [open, setOpen] = React.useState(false);
  const [fieldId, setFieldId] = React.useState(definitions[0]?.id ?? "");
  const [operator, setOperator] = React.useState<DataTableFilterOperator>("exact");
  const [value, setValue] = React.useState("");
  const [valueTo, setValueTo] = React.useState("");
  const definition = definitions.find((item) => item.id === fieldId);
  const availableOperators = definition?.operators ?? ALL_OPERATORS;

  function addFilter() {
    if (!fieldId || !value.trim()) return;
    const next: DataTableFilter = {
      id: fieldId,
      operator,
      value: value.trim(),
      ...(operator === "between" && valueTo.trim() ? { valueTo: valueTo.trim() } : {}),
    };
    const duplicate = filters.some(
      (f) =>
        f.id === next.id &&
        f.operator === next.operator &&
        f.value === next.value &&
        f.valueTo === next.valueTo,
    );
    if (!duplicate) onFiltersChange([...filters, next]);
    setValue("");
    setValueTo("");
    setOpen(false);
  }

  function setField(nextFieldId: string) {
    const nextDefinition = definitions.find((item) => item.id === nextFieldId);
    setFieldId(nextFieldId);
    setOperator(nextDefinition?.operators?.[0] ?? "exact");
    setValue("");
    setValueTo("");
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover onOpenChange={setOpen} open={open}>
        <PopoverTrigger asChild>
          <Button size="sm" type="button" variant="outline">
            <Filter aria-hidden="true" />
            {labels.add}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80">
          <div className="grid gap-3">
            <label className="grid gap-1.5 text-sm font-medium">
              {labels.field}
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                onChange={(event) => setField(event.target.value)}
                value={fieldId}
              >
                {definitions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              {labels.operator}
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                onChange={(event) => setOperator(event.target.value as DataTableFilterOperator)}
                value={operator}
              >
                {availableOperators.map((item) => (
                  <option key={item} value={item}>
                    {labels.operators[item]}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-1.5 text-sm font-medium">
              <label htmlFor={`${uid}-value`}>{labels.value}</label>
              {definition?.options ? (
                <select
                  id={`${uid}-value`}
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  onChange={(event) => setValue(event.target.value)}
                  value={value}
                >
                  <option value="">{definition.placeholder ?? labels.value}</option>
                  {definition.options.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  id={`${uid}-value`}
                  onChange={(event) => setValue(event.target.value)}
                  placeholder={definition?.placeholder}
                  value={value}
                />
              )}
            </div>
            {operator === "between" ? (
              <div className="grid gap-1.5 text-sm font-medium">
                <label htmlFor={`${uid}-value-to`}>{labels.valueTo}</label>
                <Input
                  id={`${uid}-value-to`}
                  onChange={(event) => setValueTo(event.target.value)}
                  value={valueTo}
                />
              </div>
            ) : null}
            <Button
              disabled={!fieldId || !value.trim() || (operator === "between" && !valueTo.trim())}
              onClick={addFilter}
              type="button"
            >
              <Plus aria-hidden="true" />
              {labels.apply}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {filters.map((filter, index) => {
        const field = definitions.find((item) => item.id === filter.id);
        const displayValue =
          field?.options?.find((item) => item.value === filter.value)?.label ?? filter.value;
        return (
          <span
            className="inline-flex h-8 items-center gap-1 rounded-md border bg-muted/40 py-1 pr-1 pl-2 text-sm"
            key={`${filter.id}-${filter.operator}-${filter.value}-${filter.valueTo ?? ""}`}
          >
            {field?.label ?? filter.id}: {labels.operators[filter.operator]} {displayValue}
            {filter.valueTo ? ` – ${filter.valueTo}` : ""}
            <Button
              aria-label={labels.clear}
              onClick={() => onFiltersChange(filters.filter((_, filterIndex) => filterIndex !== index))}
              size="icon-xs"
              type="button"
              variant="ghost"
            >
              <X aria-hidden="true" />
            </Button>
          </span>
        );
      })}
      {filters.length ? (
        <Button onClick={() => onFiltersChange([])} size="sm" type="button" variant="ghost">
          {labels.clear}
        </Button>
      ) : null}
    </div>
  );
}

export { type DataTableFilterDefinition, DataTableFilters };
