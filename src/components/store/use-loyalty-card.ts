"use client";

import { useEffect, useState } from "react";
import { lookupLoyaltyCard } from "@/app/actions/checkout";
import type { LoyaltyCard } from "@/lib/loyalty";
import { normalizePhone } from "@/lib/utils";

/**
 * Busca o cartão fidelidade do WhatsApp digitado, com uma pequena espera para
 * não consultar a cada tecla. Enquanto o número não está completo, não busca.
 */
export function useLoyaltyCard(phone: string) {
  const normalized = normalizePhone(phone);
  const [result, setResult] = useState<{ phone: string; card: LoyaltyCard } | null>(null);

  useEffect(() => {
    if (!normalized) return;
    let active = true;
    const timer = setTimeout(() => {
      lookupLoyaltyCard(normalized)
        .then((card) => {
          if (active) setResult({ phone: normalized, card });
        })
        .catch(() => {
          // Sem cartão na tela não impede ninguém de comprar.
        });
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [normalized]);

  const card = result && result.phone === normalized ? result.card : null;
  return { phone: normalized, card, loading: normalized !== null && card === null };
}
