import { Gift, MessageCircle, Stamp } from "lucide-react";
import { LoyaltyLookup } from "@/components/store/loyalty-lookup";
import { LOYALTY_GOAL } from "@/lib/loyalty";

export const metadata = {
  title: "Cartão fidelidade",
  description: `A cada pedido, um selo. Com ${LOYALTY_GOAL} selos, você ganha um voucher de 100%.`,
};

const STEPS = [
  {
    icon: MessageCircle,
    title: "Coloque seu WhatsApp",
    text: "Na hora de finalizar o pedido. É ele que identifica o seu cartão — sem cadastro nem senha.",
  },
  {
    icon: Stamp,
    title: "Ganhe um selo por pedido",
    text: "O selo entra quando a loja confirma o pedido.",
  },
  {
    icon: Gift,
    title: `${LOYALTY_GOAL} selos = voucher de 100%`,
    text: "Cartão completo, a loja libera seu voucher para usar em um pedido.",
  },
];

export default function FidelidadePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <span className="inline-flex items-center gap-2 rounded-full border border-accent-400/25 bg-accent-400/10 px-3 py-1 text-xs font-medium text-accent-300">
        <Gift size={13} /> Cartão fidelidade
      </span>
      <h1 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl">
        A cada pedido, um selo. Com {LOYALTY_GOAL}, o próximo é por nossa conta.
      </h1>
      <p className="mt-3 max-w-xl text-white/55">
        Seu número de WhatsApp é o seu cartão. Coloque ele ao finalizar o pedido e os selos vão
        somando sozinhos.
      </p>

      <ol className="mt-8 grid gap-3 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, text }, index) => (
          <li key={title} className="surface p-5">
            <span className="flex items-center gap-2 text-xs font-semibold text-white/40">
              <span className="grid size-6 place-items-center rounded-full bg-accent-400/15 text-accent-300">
                {index + 1}
              </span>
              <Icon size={15} className="text-accent-300" />
            </span>
            <h2 className="mt-3 text-sm font-bold text-white">{title}</h2>
            <p className="mt-1 text-sm text-white/50">{text}</p>
          </li>
        ))}
      </ol>

      <LoyaltyLookup />
    </div>
  );
}
