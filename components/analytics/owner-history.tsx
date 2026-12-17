"use client";

import { useState, useTransition } from "react";
import { loadOwnerHistory } from "@/actions/owner-device-actions";
import { OwnerDevices } from "./owner-devices";

export function OwnerHistory() {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadOwnerHistory>>>();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function load() {
    if (data || pending) return;
    setFailed(false);
    startTransition(async () => {
      try { setData(await loadOwnerHistory()); }
      catch { setFailed(true); }
    });
  }

  return <details className="visitor-owner" onToggle={event => {
    if (event.currentTarget.open) load();
  }}>
    <summary>My devices and sign-in history</summary>
    {pending && <div role="status" aria-label="Loading your devices" className="visit-notes">
      <i className="visit-bar" /><i className="visit-bar" />
    </div>}
    {failed && <p role="alert">Couldn’t load your devices. <button className="text-button" onClick={load}>Try again</button></p>}
    {data && <OwnerDevices data={data} onRename={(id, name) => {
      const old = data.devices.find(device => device.id === id);
      if (!old) return;
      setData({
        devices: data.devices.map(device => device.id === id ? { ...device, name } : device),
        logins: data.logins.map(login => login.deviceId === id ? { ...login, name } : login),
      });
    }} />}
  </details>;
}
