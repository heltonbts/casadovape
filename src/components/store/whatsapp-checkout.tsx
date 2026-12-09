"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Gift, Loader2, MessageCircle, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button, ButtonLink } from "@/components/ui/button";
import { LoyaltyStamps } from "@/components/store/loyalty-stamps";
import { useLoyaltyCard } from "@/components/store/use-loyalty-card";
import { createWhatsappOrder } from "@/app/actions/checkout";
import { useSavedCustomer } from "@/lib/customer-store";
import { VOUCHER_LABEL } from "@/lib/loyalty";
import { cartSubtotal, useCart } from "@/lib/cart";
import { buildCartMessage } from "@/lib/order-message";
import { brl, maskPhoneInput, normalizePhone, whatsappLink } from "@/lib/utils";

/**
 * Última etapa da compra. O clique grava o pedido (PENDING, sem cadastro) e
 * só então manda o cliente para o WhatsApp com a mensagem pronta, já com o
 * número do pedido — é assim que a conversa e a linha do painel se encontram.
 *
 * A ida é `location.href`, e não `window.open`: depois do `await` do Server
 * Action o navegador trata a abertura de aba como pop-up e bloqueia.
 *
 * Nome e WhatsApp ficam salvos no aparelho depois do primeiro pedido, e o
 * WhatsApp é também o cartão fidelidade: o cartão aparece aqui mesmo, assim
 * que o número fica completo.
 */
export function WhatsappCheckout({
  whatsapp,
  storeName,
}: {
  whatsapp: string;
  storeName: string;
}) {
  const { items, hydrated, clear } = useCart();
  const saved = useSavedCustomer();
  // `null` = ainda não mexeu no campo, então vale o que ficou salvo.
  const [nameInput, setName] = useState<string | null>(null);
  const [phoneInput, setPhone] = useState<string | null>(null);
  const [voucherChecked, setVoucherChecked] = useState(false);
  const [pending, startTransition] = useTransition();
  const total = cartSubtotal(items);

  const name = nameInput ?? saved.name;
  const phone = phoneInput ?? maskPhoneInput(saved.phone);
  const loyalty = useLoyaltyCard(phone);
  const useVoucher = voucherChecked && (loyalty.card?.vouchers ?? 0) > 0;
  const hasSaved = Boolean(saved.name || saved.phone);

  function submit() {
    if (name.trim().length < 2) {
      toast.error("Digite seu nome para a gente te chamar");
      return;
    }
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      toast.error("Digite seu WhatsApp com DDD — ele é o seu cartão fidelidade");
      return;
    }

    startTransition(async () => {
      const result = await createWhatsappOrder({
        customerPhone: normalizedPhone,
        useVoucher,
        customerName: name,
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      saved.save({ name, phone: normalizedPhone });
      const link = whatsappLink(
        whatsapp,
        buildCartMessage(items, storeName, result.orderNumber, name.trim(), { useVoucher }),
      );
      // Navega antes de limpar: `clear()` primeiro re-renderiza a tela como
      // "carrinho vazio" no instante que antecede a saída da página.
      window.location.href = link;
      clear();
    });
  }

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="surface h-64 animate-pulse" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="surface grid place-items-center gap-4 p-16 text-center">
          <ShoppingBag size={40} className="text-white/25" />
          <h1 className="text-xl font-bold text-white">Seu carrinho está vazio</h1>
          <p className="max-w-sm text-sm text-white/45">
            Escolha os produtos e finalize o pedido pelo WhatsApp.
          </p>
          <ButtonLink href="/produtos" className="mt-2">
            Ver produtos
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-2 text-3xl font-black tracking-tight text-white">Finalizar pedido</h1>
      <p className="mb-6 text-sm text-white/50">
        Confira os itens abaixo. Ao continuar, registramos seu pedido e abrimos o WhatsApp da loja
        com a mensagem já escrita — é só enviar. A entrega e o pagamento a gente combina na conversa.
      </p>

      <section className="surface p-5">
        <ul className="divide-y divide-white/8">
          {items.map((item) => (
            <li key={item.variantId} className="flex items-start gap-3 py-3 first:pt-0">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-white">
                  {item.quantity}x {item.productName}
                </span>
                {item.variantName !== "Padrão" && (
                  <span className="text-xs text-white/45">{item.variantName}</span>
                )}
              </span>
              <span className="text-sm font-bold text-white">
                {brl(item.unitCents * item.quantity)}
              </span>
            </li>
          ))}
        </ul>

        <div className="my-4 h-px bg-white/8" />

        <div className="flex items-center justify-between text-sm">
          <span className="text-white/50">Entrega</span>
          <span className="font-medium text-emerald-300">Grátis em Aracati</span>
        </div>
        <div className="mt-3 flex items-end justify-between">
          <span className="text-sm text-white/50">Total</span>
          <span className="text-2xl font-black text-white">{brl(total)}</span>
        </div>

        <div className="mt-5">
          <div className="flex items-baseline justify-between gap-3">
            <label className="label" htmlFor="customer-name">
              Seu nome
            </label>
            {hasSaved && (
              <button
                type="button"
                onClick={() => {
                  saved.forget();
                  setName("");
                  setPhone("");
                  setVoucherChecked(false);
                }}
                className="text-xs text-white/40 hover:text-white"
              >
                Não é você?
              </button>
            )}
          </div>
          <input
            id="customer-name"
            className="field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Como podemos te chamar?"
            autoComplete="name"
            enterKeyHint="next"
          />
        </div>

        <div className="mt-3">
          <label className="label" htmlFor="customer-phone">
            Seu WhatsApp
          </label>
          <input
            id="customer-phone"
            type="tel"
            inputMode="tel"
            className="field"
            value={phone}
            onChange={(e) => setPhone(maskPhoneInput(e.target.value))}
            placeholder="(88) 99999-9999"
            autoComplete="tel-national"
            enterKeyHint="send"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submit();
              }
            }}
          />
          <p className="mt-1.5 text-xs text-white/35">
            Fica salvo neste aparelho para o próximo pedido.
          </p>
        </div>

        <CheckoutLoyalty
          loyalty={loyalty}
          units={items.reduce((sum, i) => sum + i.quantity, 0)}
          useVoucher={useVoucher}
          onUseVoucherChange={setVoucherChecked}
        />

        <Button
          type="button"
          onClick={submit}
          disabled={pending}
          variant="whatsapp"
          size="lg"
          className="mt-3 w-full"
        >
          {pending ? <Loader2 size={18} className="animate-spin" /> : <MessageCircle size={18} />}
          {pending ? "Registrando pedido…" : "Enviar pedido no WhatsApp"}
        </Button>

        <Link
          href="/carrinho"
          className="mt-3 block text-center text-xs text-white/45 hover:text-white"
        >
          Voltar ao carrinho
        </Link>
      </section>
    </div>
  );
}

/**
 * O cartão fidelidade dentro do checkout. Sem número, explica como funciona;
 * com número, mostra os selos e o que este pedido acrescenta.
 */
function CheckoutLoyalty({
  loyalty,
  units,
  useVoucher,
  onUseVoucherChange,
}: {
  loyalty: ReturnType<typeof useLoyaltyCard>;
  /** Produtos no carrinho: cada um vale um selo. */
  units: number;
  useVoucher: boolean;
  onUseVoucherChange: (value: boolean) => void;
}) {
  const { card } = loyalty;

  if (!card) {
    return (
      <div className="mt-4 flex gap-3 rounded-xl border border-accent-400/20 bg-accent-400/5 p-3.5">
        {loyalty.loading ? (
          <Loader2 size={18} className="mt-0.5 shrink-0 animate-spin text-accent-300" />
        ) : (
          <Gift size={18} className="mt-0.5 shrink-0 text-accent-300" />
        )}
        <p className="text-xs leading-relaxed text-white/60">
          <strong className="text-accent-300">Seu WhatsApp é o seu cartão fidelidade.</strong> Cada
          produto comprado vale 1 selo; com 10 selos você ganha um voucher de {VOUCHER_LABEL}.
        </p>
      </div>
    );
  }

  const remaining = card.goal - card.stamps - units;
  const message = useVoucher
    ? "Pedido com voucher não soma selo."
    : card.ready
      ? `Seu cartão está completo! A loja libera seu voucher de ${VOUCHER_LABEL} — é só falar com a gente.`
      : remaining <= 0
        ? `Com este pedido seu cartão fica completo e você ganha um voucher de ${VOUCHER_LABEL}.`
        : `Este pedido vale mais ${units === 1 ? "1 selo" : `${units} selos`} quando for confirmado. Depois dele, faltam ${remaining}.`;

  return (
    <div className="mt-4 rounded-xl border border-accent-400/20 bg-accent-400/5 p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
          <Gift size={16} className="text-accent-300" /> Cartão fidelidade
        </span>
        <span className="text-xs font-semibold text-accent-300">
          {Math.min(card.stamps, card.goal)}/{card.goal} selos
        </span>
      </div>
      <LoyaltyStamps
        stamps={card.stamps}
        goal={card.goal}
        adding={useVoucher || card.ready ? 0 : units}
        className="max-w-xs"
      />
      <p className="mt-3 text-xs leading-relaxed text-white/60">{message}</p>

      {card.vouchers > 0 && (
        <label className="mt-3 flex items-start gap-2.5 rounded-lg border border-emerald-400/25 bg-emerald-400/5 p-3 text-sm text-emerald-200">
          <input
            type="checkbox"
            className="mt-0.5 size-4 shrink-0 accent-emerald-500"
            checked={useVoucher}
            onChange={(e) => onUseVoucherChange(e.target.checked)}
          />
          <span>
            Usar meu voucher de {VOUCHER_LABEL} neste pedido
            <span className="block text-xs text-emerald-200/60">
              {card.vouchers > 1
                ? `Você tem ${card.vouchers} vouchers liberados.`
                : "Você tem 1 voucher liberado."}{" "}
              A loja confirma o desconto na conversa.
            </span>
          </span>
        </label>
      )}
    </div>
  );
}
