"use client";
import { Checkbox, ControlForm, TapSelect } from "@/components/forms/controls";
import { useActionState } from "react";
import { updateEnquiry, deleteEnquiry } from "@/actions/enquiry-actions";
export function EnquiryControls({ id, status }: { id: string; status: string }) {
  const [updated, update, updating] = useActionState(updateEnquiry, { message: "" });
  const [deleted, remove, deleting] = useActionState(deleteEnquiry, { message: "" });
  return <div className="enquiry-controls">
    <ControlForm action={update}>
      <input type="hidden" name="id" value={id} />
      <TapSelect key={status} label="Follow-up" name="status" required defaultValue={status}
        options={[{ value: "NEW", label: "New" }, { value: "CONTACTED", label: "Contacted" }, { value: "CLOSED", label: "Closed" }]} />
      <button className="btn btn-secondary" disabled={updating}>{updating ? "Saving…" : "Save status"}</button>
      <p role="status">{updated.message}</p>
    </ControlForm>
    <details>
      <summary>Delete enquiry</summary>
      <ControlForm action={remove}>
        <input type="hidden" name="id" value={id} />
        <Checkbox name="confirm" required>Permanently delete this enquiry, including any recording, transcript and cost records.</Checkbox>
        <button className="btn btn-secondary" disabled={deleting}>{deleting ? "Deleting…" : "Delete enquiry"}</button>
        <p role="status">{deleted.message}</p>
      </ControlForm>
    </details>
  </div>;
}
