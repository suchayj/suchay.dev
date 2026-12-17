"use client";

import { createContext, useContext, useId, useState, type ComponentPropsWithRef } from "react";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
type Issue = { name: string; message: string };
const Feedback = createContext<Issue | null>(null);

function issueFor(field: Field) {
  const value = field.type === "password" ? field.value : field.value.trim();
  if (field.required && !value) return "Complete this field.";
  if (field instanceof HTMLInputElement) {
    if (field.type === "checkbox" && field.required && !field.checked) return "Confirm this before continuing.";
    if (field.type === "radio" && field.required && !new FormData(field.form!).has(field.name)) return "Choose an option.";
    if (field.type === "email" && value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) return "Enter a valid email address.";
    if (field.name === "confirmPassword" && value !== new FormData(field.form!).get("newPassword")) return "Passwords do not match.";
  }
  if ("minLength" in field && value && value.length < field.minLength) return `Enter at least ${field.minLength} characters.`;
  return "";
}

// One correction at a time. Server actions still validate every submitted value.
export function ControlForm({ onSubmit, ...props }: ComponentPropsWithRef<"form">) {
  const [issue, setIssue] = useState<Issue | null>(null);
  return <Feedback.Provider value={issue}>
    <form {...props} noValidate onInput={event => {
      if (!issue) return;
      const field = event.currentTarget.querySelector<Field>(`[name="${CSS.escape(issue.name)}"]`);
      const message = field && issueFor(field);
      if (!message) setIssue(null);
      else if (issue.message !== message) setIssue({ name: issue.name, message });
    }} onSubmit={event => {
      for (const field of event.currentTarget.elements) {
        if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) continue;
        if (!field.name || field.type === "hidden" || field.matches(":disabled")) continue;
        const message = issueFor(field);
        if (!message) continue;
        event.preventDefault();
        setIssue({ name: field.name, message });
        field.focus();
        return;
      }
      setIssue(null);
      onSubmit?.(event);
    }} />
  </Feedback.Provider>;
}

function useFeedback(name?: string, describedBy?: string) {
  const issue = useContext(Feedback);
  const id = useId();
  if (!issue || issue.name !== name) return {};
  return {
    attributes: { "aria-invalid": true, "aria-describedby": [describedBy, id].filter(Boolean).join(" ") },
    error: <small className="control-error" id={id} role="alert">{issue.message}</small>,
  };
}

export function TextInput({ className = "", ...props }: ComponentPropsWithRef<"input">) {
  const { attributes, error } = useFeedback(props.name, props["aria-describedby"]);
  const input = "value" in props ? { ...props, value: props.value ?? "" } : props;
  const email = props.type === "email" ? { inputMode: "email" as const, autoCapitalize: "none", autoCorrect: "off", spellCheck: false } : {};
  return <>
    <input className={`site-control ${className}`} {...email} {...input} {...attributes} />
    {error}
  </>;
}

export function Textarea({ className = "", ...props }: ComponentPropsWithRef<"textarea">) {
  const { attributes, error } = useFeedback(props.name, props["aria-describedby"]);
  return <><textarea className={`site-control ${className}`} {...props} {...attributes} />{error}</>;
}

export function Select({ className = "", ...props }: ComponentPropsWithRef<"select">) {
  const { attributes, error } = useFeedback(props.name, props["aria-describedby"]);
  return <><select className={`site-control ${className}`} {...props} {...attributes} />{error}</>;
}

export function Checkbox({ children, className = "", ...props }: ComponentPropsWithRef<"input">) {
  const { attributes, error } = useFeedback(props.name, props["aria-describedby"]);
  return <div className={className}>
    <label className="control-check">
      <input type="checkbox" {...props} {...attributes} />
      <span>{children}</span>
    </label>
    {error}
  </div>;
}

type Choice = { value: string; label: string };
export function TapSelect({ label, name, options, defaultValue, className, required }: {
  label: string; name: string; options: Choice[]; defaultValue?: string; className?: string; required?: boolean;
}) {
  const { attributes, error } = useFeedback(name);
  return <fieldset className={`tap-select ${className ?? ""}`}>
    <legend>{label}</legend>
    <div>{options.map(option => <label key={option.value}>
      <input type="radio" name={name} value={option.value} defaultChecked={option.value === defaultValue} required={required} {...attributes} />
      <span>{option.label}</span>
    </label>)}</div>
    {error}
  </fieldset>;
}
