import { brl } from "@/lib/utils";
import type { OrderStatus } from "@/generated/prisma/enums";

/**
 * Regras do cartão fidelidade, num arquivo que roda dos dois lados: a loja
 * mostra o cartão e o painel decide quando liberar o voucher.
 *
 * Cada PRODUTO de um pedido confirmado vale um selo: um pedido com 3 unidades
 * vale 3 selos, e um combo conta como 1. Pedido aguardando não conta (ainda
 * pode não acontecer), cancelado não conta, e o pedido que usou o voucher
 * também não. Com `LOYALTY_GOAL` selos o cartão fica completo e o dono libera,
 * à mão, um voucher que abate `LOYALTY_VOUCHER_CENTS` de um pedido.
 */
export const LOYALTY_GOAL = 10;

/** Valor do voucher, em centavos: R$ 100. */
export const LOYALTY_VOUCHER_CENTS = 10_000;

/** "R$ 100" — o valor do voucher do jeito que aparece nos textos. */
export const VOUCHER_LABEL = brl(LOYALTY_VOUCHER_CENTS).replace(/,00$/, "");

/** Status em que o pedido virou venda: vale selo e entra no LTV. */
export const CONFIRMED_STATUSES: OrderStatus[] = ["PAID", "SHIPPED", "DELIVERED"];

export type LoyaltyCard = {
  /** Selos no cartão agora. Passa da meta enquanto o voucher não é liberado. */
  stamps: number;
  goal: number;
  /** Cartão completo, esperando o dono liberar o voucher. */
  ready: boolean;
  /** Vouchers liberados e ainda não usados. */
  vouchers: number;
};

/**
 * @param earned  produtos que valem selo
 * @param traded  selos já trocados por vouchers
 * @param vouchers vouchers liberados e não usados
 */
export function loyaltyCard(earned: number, traded: number, vouchers: number): LoyaltyCard {
  const stamps = Math.max(0, earned - traded);
  return { stamps, goal: LOYALTY_GOAL, ready: stamps >= LOYALTY_GOAL, vouchers };
}

export const EMPTY_CARD: LoyaltyCard = loyaltyCard(0, 0, 0);
