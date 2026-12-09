"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Gift, X } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { LoyaltyStamps } from "@/components/store/loyalty-stamps";
import { LOYALTY_GOAL, VOUCHER_LABEL } from "@/lib/loyalty";

const SEEN_KEY = "cdv-loyalty-popup";
const AGE_KEY = "cdv-age-ok";
const EVENTS = ["cdv-age-change", "cdv-loyalty-popup-change", "storage"];

/** Páginas em que o aviso atrapalharia ou repetiria o que já está na tela. */
const HIDDEN_ON = ["/checkout", "/fidelidade"];

function subscribe(onChange: () => void) {
  for (const name of EVENTS) window.addEventListener(name, onChange);
  return () => {
    for (const name of EVENTS) window.removeEventListener(name, onChange);
  };
}

/**
 * Aviso do cartão fidelidade, uma vez por navegador. Espera o portão de idade
 * ser confirmado (os dois modais nunca aparecem juntos) e mais alguns segundos,
 * para o cliente ver a loja antes do recado.
 *
 * Como no portão de idade, o estado vem do localStorage por
 * `useSyncExternalStore`, e no servidor o aviso conta como já visto.
 */
export function LoyaltyPopup({ waitForAgeGate }: { waitForAgeGate: boolean }) {
  const pathname = usePathname();
  const eligible = useSyncExternalStore(
    subscribe,
    () =>
      (!waitForAgeGate || localStorage.getItem(AGE_KEY) === "1") &&
      localStorage.getItem(SEEN_KEY) !== "1",
    () => false,
  );
  const [delayDone, setDelayDone] = useState(false);

  useEffect(() => {
    if (!eligible) return;
    const timer = setTimeout(() => setDelayDone(true), 2500);
    return () => clearTimeout(timer);
  }, [eligible]);

  const open = eligible && delayDone && !HIDDEN_ON.includes(pathname);

  const dismiss = useCallback(() => {
    localStorage.setItem(SEEN_KEY, "1");
    window.dispatchEvent(new Event("cdv-loyalty-popup-change"));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismiss]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-90 grid place-items-end bg-ink-950/75 p-4 backdrop-blur-sm sm:place-items-center"
      onClick={dismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="loyalty-popup-title"
        onClick={(event) => event.stopPropagation()}
        className="surface relative w-full max-w-md overflow-hidden"
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Fechar"
          className="absolute right-3 top-3 z-10 grid size-9 place-items-center rounded-xl text-white/50 hover:bg-white/10 hover:text-white"
        >
          <X size={18} />
        </button>

        <div className="bg-gradient-to-br from-brand-600/40 via-brand-500/15 to-accent-500/20 p-6 pb-5">
          <span className="grid size-12 place-items-center rounded-2xl bg-accent-400 text-ink-950 shadow-lg shadow-accent-500/30">
            <Gift size={24} />
          </span>
          <h2 id="loyalty-popup-title" className="mt-4 text-2xl font-black leading-tight text-white">
            Cartão fidelidade: {LOYALTY_GOAL} produtos e você ganha {VOUCHER_LABEL}
          </h2>
          <LoyaltyStamps stamps={0} goal={LOYALTY_GOAL} adding={1} className="mt-5 max-w-xs" />
        </div>

        <div className="p-6 pt-5">
          <p className="text-sm leading-relaxed text-white/65">
            Coloque seu <strong className="text-white">WhatsApp</strong> ao finalizar o pedido: é
            ele que conta os seus selos. Cada produto comprado vale 1 selo e, com {LOYALTY_GOAL},
            você ganha um <strong className="text-accent-300">voucher de {VOUCHER_LABEL}</strong> para
            usar em um pedido.
          </p>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <Button type="button" onClick={dismiss} autoFocus>
              Bora comprar
            </Button>
            <ButtonLink href="/fidelidade" variant="outline" onClick={dismiss}>
              Como funciona
            </ButtonLink>
          </div>
        </div>
      </div>
    </div>
  );
}
