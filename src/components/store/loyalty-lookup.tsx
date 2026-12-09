"use client";

import { useState } from "react";
import { Gift, Loader2 } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { LoyaltyStamps } from "@/components/store/loyalty-stamps";
import { useLoyaltyCard } from "@/components/store/use-loyalty-card";
import { useSavedCustomer } from "@/lib/customer-store";
import { LOYALTY_GOAL, VOUCHER_LABEL } from "@/lib/loyalty";
import { maskPhoneInput } from "@/lib/utils";

/** Consulta do cartão pelo WhatsApp, já preenchido com o número salvo. */
export function LoyaltyLookup() {
  const saved = useSavedCustomer();
  const [phoneInput, setPhone] = useState<string | null>(null);
  const phone = phoneInput ?? maskPhoneInput(saved.phone);
  const { card, loading } = useLoyaltyCard(phone);

  const stamps = card ? Math.min(card.stamps, card.goal) : 0;

  return (
    <section className="surface mt-8 overflow-hidden">
      <div className="bg-gradient-to-br from-brand-600/30 via-brand-500/10 to-accent-500/15 p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 font-black text-white">
            <Gift size={18} className="text-accent-300" /> Meu cartão
          </span>
          <span className="text-sm font-semibold text-accent-300">
            {stamps}/{LOYALTY_GOAL} selos
          </span>
        </div>

        <LoyaltyStamps
          stamps={stamps}
          goal={card?.goal ?? LOYALTY_GOAL}
          className="mt-5 max-w-sm"
        />

        <p className="mt-4 min-h-10 text-sm text-white/65">
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 size={14} className="animate-spin" /> Buscando seu cartão…
            </span>
          ) : !card ? (
            "Digite seu WhatsApp para ver seus selos."
          ) : card.vouchers > 0 ? (
            <strong className="text-emerald-300">
              Você tem {card.vouchers > 1 ? `${card.vouchers} vouchers` : "1 voucher"} de{" "}
              {VOUCHER_LABEL} liberado! Marque “usar meu voucher” ao finalizar o próximo pedido.
            </strong>
          ) : card.ready ? (
            <strong className="text-accent-300">
              Cartão completo! Fale com a gente no WhatsApp para liberar seu voucher de {VOUCHER_LABEL}.
            </strong>
          ) : card.stamps === 0 ? (
            "Ainda sem selos neste número. Seu primeiro pedido confirmado já conta."
          ) : (
            `Faltam ${card.goal - card.stamps} ${card.goal - card.stamps === 1 ? "selo" : "selos"} para o seu voucher de ${VOUCHER_LABEL}.`
          )}
        </p>
      </div>

      <div className="border-t border-white/8 p-6 sm:p-8">
        <label className="label" htmlFor="loyalty-phone">
          Seu WhatsApp
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="loyalty-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            className="field flex-1"
            placeholder="(88) 99999-9999"
            value={phone}
            onChange={(e) => setPhone(maskPhoneInput(e.target.value))}
          />
          <ButtonLink href="/produtos">Fazer um pedido</ButtonLink>
        </div>
        <p className="mt-2 text-xs text-white/35">
          Os selos aparecem quando a loja confirma o pedido. Pedido pago com voucher não soma selo.
        </p>
      </div>
    </section>
  );
}
