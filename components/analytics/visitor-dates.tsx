"use client";
import { useState } from "react";
import { DateInput } from "@/components/forms/date-input";
import type { VisitorFilter } from "@/lib/analytics/visitor-presentation";

export function VisitorDates({ filter, apply }: {
  filter: VisitorFilter;
  apply: (start: string, end: string) => void;
}) {
  const [start, setStart] = useState(filter.start ?? "");
  const [end, setEnd] = useState(filter.end ?? "");
  const [submitted, setSubmitted] = useState(false);
  const reversed = Boolean(start && end && end < start);
  return <div className="visitor-date-range">
    <DateInput label="From" value={start} onChange={setStart} error={submitted && !start ? "Choose a start date." : undefined} />
    <DateInput label="To" value={end} onChange={setEnd} error={submitted && reversed ? "Choose the same or a later date." : undefined} />
    <button type="button" onClick={event => {
      setSubmitted(true);
      if (!start || reversed) {
        event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button[aria-haspopup=dialog]")[start ? 1 : 0]?.focus();
        return;
      }
      setSubmitted(false);
      apply(start, end || start);
    }}>Apply dates</button>
  </div>;
}
