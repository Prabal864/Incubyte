import { useState, type FormEvent } from "react";
import { EVENT_CATEGORIES, type EventSearchParams } from "../api/types";
import { validateSearchFilters, type SearchFilterErrors } from "../lib/validation";
import { Button, SelectField, TextField } from "./ui";

export interface SearchFiltersProps {
  onSearch: (params: EventSearchParams) => void;
  onReset: () => void;
}

const EMPTY = { name: "", venue: "", category: "", dateFrom: "", dateTo: "", minPrice: "", maxPrice: "" };

export function SearchFilters({ onSearch, onReset }: SearchFiltersProps) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<SearchFilterErrors>({});

  const set = (key: keyof typeof EMPTY) => (changeEvent: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [key]: changeEvent.target.value }));

  function submit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    const problems = validateSearchFilters(values);
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;

    const params: EventSearchParams = {};
    if (values.name.trim()) params.name = values.name.trim();
    if (values.venue.trim()) params.venue = values.venue.trim();
    if (values.category) params.category = values.category as EventSearchParams["category"];
    if (values.dateFrom) params.dateFrom = values.dateFrom;
    if (values.dateTo) params.dateTo = values.dateTo;
    if (values.minPrice.trim()) params.minPrice = values.minPrice.trim();
    if (values.maxPrice.trim()) params.maxPrice = values.maxPrice.trim();
    onSearch(params);
  }

  function reset() {
    setValues(EMPTY);
    setErrors({});
    onReset();
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label="Search events"
      className="mb-8 rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TextField label="Name" value={values.name} onChange={set("name")} placeholder="Event name" />
        <TextField label="Venue" value={values.venue} onChange={set("venue")} placeholder="Venue" />
        <SelectField label="Category" value={values.category} onChange={set("category")}>
          <option value="">All categories</option>
          {EVENT_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </SelectField>
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Min price" type="number" inputMode="decimal" min={0} value={values.minPrice} onChange={set("minPrice")} error={errors.price} />
          <TextField label="Max price" type="number" inputMode="decimal" min={0} value={values.maxPrice} onChange={set("maxPrice")} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <TextField label="From date" type="date" value={values.dateFrom} onChange={set("dateFrom")} error={errors.dates} />
          <TextField label="To date" type="date" value={values.dateTo} onChange={set("dateTo")} />
        </div>
        <div className="flex items-end gap-3 sm:col-span-2">
          <Button type="submit">Search</Button>
          <Button variant="secondary" onClick={reset}>
            Reset
          </Button>
        </div>
      </div>
    </form>
  );
}
