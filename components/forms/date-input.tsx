"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useRef, useState } from "react";
import { todayDateInput, indiaCalendarBoundary } from "@/lib/analytics/visitor-presentation";
import { TextInput } from "./controls";

const display = (iso: string) => iso.split("-").reverse().join("/");
const asIso = (text: string) => /^\d{2}\/\d{2}\/\d{4}$/.test(text.trim()) ? text.trim().split("/").reverse().join("-") : "";
const iso = (date: Date) => date.toISOString().slice(0, 10);
const monthLabel = new Intl.DateTimeFormat("en-IN", { year: "numeric", month: "long", timeZone: "UTC" });

export function DateInput({ label, value, onChange, error }: {
  label: string; value: string; onChange: (value: string) => void; error?: string;
}) {
  const id = useId();
  const panel = useRef<HTMLDialogElement>(null);
  const [month, setMonth] = useState("");
  const [draft, setDraft] = useState("");
  const [invalid, setInvalid] = useState(false);
  const today = todayDateInput();
  const first = new Date((month || today.slice(0, 7)) + "-01T00:00:00Z");
  function move(by: number) {
    const next = new Date(first);
    next.setUTCMonth(first.getUTCMonth() + by);
    setMonth(iso(next).slice(0, 7));
  }
  function choose(date: string) {
    onChange(date);
    panel.current?.close();
  }
  function apply() {
    const date = asIso(draft);
    if (!indiaCalendarBoundary(date) || date > today) return setInvalid(true);
    choose(date);
  }
  return <div className="date-control">
    <label htmlFor={id}>{label}</label>
    <button id={id} type="button" aria-haspopup="dialog"
      aria-describedby={error ? id + "-error" : undefined}
      onClick={() => {
        setMonth((value || today).slice(0, 7));
        setDraft(""); setInvalid(false);
        panel.current?.showModal();
      }}>
      <CalendarDays size={15} aria-hidden />{value ? display(value) : "Select date"}
    </button>
    {error && <small className="control-error" id={id + "-error"} role="alert">{error}</small>}
    <dialog ref={panel} aria-label={label + " date in IST"} className="date-panel"
      onPointerDown={event => { if (event.target === event.currentTarget) panel.current?.close(); }}>
      <div>
        <header>
          <button type="button" aria-label="Previous month" disabled={month === "0100-01"} onClick={() => move(-1)}><ChevronLeft size={16} /></button>
          <strong aria-live="polite">{monthLabel.format(first)}</strong>
          <button type="button" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => move(1)}><ChevronRight size={16} /></button>
        </header>
        <div className="calendar-grid">
          {["Su","Mo","Tu","We","Th","Fr","Sa"].map(day => <span key={day}>{day}</span>)}
          {Array.from({ length: 42 }, (_, i) => {
            const day = new Date(first);
            day.setUTCDate(i + 1 - first.getUTCDay());
            const key = iso(day);
            if (day.getUTCMonth() !== first.getUTCMonth()) return <span key={key} />;
            return <button type="button" key={key} disabled={key > today} aria-pressed={key === value}
              aria-current={key === today ? "date" : undefined} aria-label={display(key)} onClick={() => choose(key)}>
              {day.getUTCDate()}
            </button>;
          })}
        </div>
        <TextInput placeholder="DD/MM/YYYY" aria-label="Type date as DD/MM/YYYY" value={draft}
          aria-invalid={invalid} aria-describedby={invalid ? id + "-entry" : undefined}
          onChange={event => {
            setDraft(event.target.value);
            const next = asIso(event.target.value);
            if (!event.target.value || (indiaCalendarBoundary(next) && next <= today)) setInvalid(false);
          }} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); apply(); } }} />
        {invalid && <small className="control-error" id={id + "-entry"} role="alert">Enter a valid date up to today (IST).</small>}
        <footer>
          <button type="button" onClick={() => choose(today)}>Today</button>
          <button type="button" onClick={() => choose("")}>Clear</button>
          <button type="button" onClick={() => draft ? apply() : panel.current?.close()}>{draft ? "Apply" : "Close"}</button>
        </footer>
      </div>
    </dialog>
  </div>;
}
