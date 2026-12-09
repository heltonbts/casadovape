"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { brl } from "@/lib/utils";

type FeedOrder = {
  id: string;
  number: number;
  customerName: string;
  totalCents: number;
  units: number;
};
type Feed = { latest: number; pending: number; orders: FeedOrder[] };

const POLL_MS = 15_000;
const FEED_URL = "/api/admin/pedidos/novos";
const TITLE_BADGE = /^\(\d+\) /;

// ------------------------------------------------------------------- som

let audio: AudioContext | null = null;

/**
 * O navegador só deixa tocar som depois de um gesto do usuário. O primeiro
 * clique ou tecla no painel destrava o áudio, e daí em diante o aviso toca
 * mesmo com a aba em segundo plano.
 */
function unlockAudio() {
  if (!audio) {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio = new Ctx();
  }
  if (audio.state === "suspended") audio.resume().catch(() => {});
}

/** Dois toques curtos, gerados na hora — sem arquivo de áudio para baixar. */
function playChime() {
  if (!audio || audio.state !== "running") return;
  const start = audio.currentTime;
  for (const [frequency, offset] of [
    [880, 0],
    [1318.5, 0.16],
  ]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.3, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.6);
    osc.connect(gain).connect(audio.destination);
    osc.start(start + offset);
    osc.stop(start + offset + 0.65);
  }
}

// --------------------------------------------------- permissão de notificação

export type AlertPermission = NotificationPermission | "unsupported";

const permissionListeners = new Set<() => void>();
const subscribePermission = (listener: () => void) => {
  permissionListeners.add(listener);
  return () => permissionListeners.delete(listener);
};
const readPermission = (): AlertPermission =>
  typeof Notification === "undefined" ? "unsupported" : Notification.permission;

/** Notificação do sistema. No Android o construtor não existe fora de service worker. */
function systemNotify(title: string, body: string, onClick: () => void) {
  if (readPermission() !== "granted") return;
  try {
    const notification = new Notification(title, { body, icon: "/logo.png", tag: title });
    notification.onclick = () => {
      window.focus();
      onClick();
      notification.close();
    };
  } catch {
    // Sem notificação do sistema, o toast e o som continuam valendo.
  }
}

// ------------------------------------------------------------------- hook

/**
 * Vigia os pedidos enquanto o painel está aberto. Pedido novo vira som,
 * toast com atalho para abrir, notificação do sistema (com a aba escondida) e
 * contador no título da aba. Também mantém o número de pedidos aguardando.
 */
export function useOrderAlerts() {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const [pending, setPending] = useState<number | null>(null);
  const permission = useSyncExternalStore<AlertPermission>(
    subscribePermission,
    readPermission,
    () => "default",
  );

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    let last: number | null = null;
    let unseen = 0;
    let stopped = false;
    let running = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const announce = (orders: FeedOrder[]) => {
      playChime();
      for (const order of orders.slice(-3)) {
        const title = `Novo pedido #${order.number}`;
        const body = `${order.customerName} · ${order.units} ${order.units === 1 ? "item" : "itens"} · ${brl(order.totalCents)}`;
        const open = () => router.push(`/admin/pedidos/${order.id}`);
        toast(title, { description: body, duration: 20_000, action: { label: "Abrir", onClick: open } });
        if (document.hidden) systemNotify(title, body, open);
      }
      if (orders.length > 3) toast(`E mais ${orders.length - 3} pedidos novos`);

      if (document.hidden) {
        unseen += orders.length;
        document.title = `(${unseen}) ${document.title.replace(TITLE_BADGE, "")}`;
      }

      const path = pathnameRef.current;
      if (path === "/admin" || path.startsWith("/admin/pedidos") || path.startsWith("/admin/clientes")) {
        router.refresh();
      }
    };

    const poll = async () => {
      if (running || stopped) return;
      running = true;
      clearTimeout(timer);
      try {
        const response = await fetch(last === null ? FEED_URL : `${FEED_URL}?after=${last}`, {
          cache: "no-store",
        });
        if (response.status === 401) {
          stopped = true;
          return;
        }
        if (response.ok) {
          const feed: Feed = await response.json();
          if (stopped) return;
          setPending(feed.pending);
          if (last !== null && feed.orders.length > 0) announce(feed.orders);
          last = Math.max(last ?? 0, feed.latest, ...feed.orders.map((o) => o.number));
        }
      } catch {
        // Rede caiu: tenta de novo no próximo ciclo.
      } finally {
        running = false;
        if (!stopped) timer = setTimeout(poll, POLL_MS);
      }
    };

    const onVisibility = () => {
      if (document.hidden) return;
      unseen = 0;
      document.title = document.title.replace(TITLE_BADGE, "");
      poll();
    };

    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    document.addEventListener("visibilitychange", onVisibility);
    poll();

    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [router]);

  /** Pede permissão de notificação e toca o som de teste. Precisa vir de um clique. */
  const enable = useCallback(async () => {
    unlockAudio();
    if (readPermission() === "default") await Notification.requestPermission();
    for (const listener of permissionListeners) listener();
    // Pequena espera para o áudio terminar de destravar no primeiro clique.
    setTimeout(playChime, 80);
    toast.success(
      readPermission() === "granted"
        ? "Avisos ligados: som e notificação a cada pedido novo."
        : "Som ligado. As notificações do navegador estão bloqueadas.",
    );
  }, []);

  return { pending, permission, enable };
}
