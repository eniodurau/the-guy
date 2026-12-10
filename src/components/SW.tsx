"use client";
import { useEffect } from "react";
/** Registra o service worker (deixa o app instalável na tela inicial do celular). */
export default function SW() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
