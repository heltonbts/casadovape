import type { OrderStatus } from "@/generated/prisma/enums";

/**
 * Regras do cartão fidelidade, num arquivo que roda dos dois lados: a loja
 * mostra o cartão e o painel decide quando liberar o voucher.
 *
 * Cada pedido CONFIRMADO vale um selo. Pedido aguardando não conta (ainda pode
 * não acontecer), cancelado não conta, e o pedido pago com o próprio voucher
 * também não. Com `LOYALTY_GOAL` selos o cartão fica completo e o dono libera,
 * à mão, um voucher de 100% em um pedido.
 */
export const LOYALTY_GOAL = 10;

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
 * @param earned  pedidos que valem selo
 * @param traded  selos já trocados por vouchers
 * @param vouchers vouchers liberados e não usados
 */
export function loyaltyCard(earned: number, traded: number, vouchers: number): LoyaltyCard {
  const stamps = Math.max(0, earned - traded);
  return { stamps, goal: LOYALTY_GOAL, ready: stamps >= LOYALTY_GOAL, vouchers };
}

export const EMPTY_CARD: LoyaltyCard = loyaltyCard(0, 0, 0);
