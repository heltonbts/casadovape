import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { CONFIRMED_STATUSES, EMPTY_CARD, loyaltyCard, type LoyaltyCard } from "@/lib/loyalty";
import { normalizePhone } from "@/lib/utils";
import { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Basta o `order` e o `loyaltyReward`: serve tanto o `db` quanto uma transação. */
type Reader = Pick<typeof db, "orderItem" | "loyaltyReward">;

/** Os status confirmados como literais de SQL (são constantes, não entrada do usuário). */
const CONFIRMED_SQL = Prisma.raw(CONFIRMED_STATUSES.map((s) => `'${s}'`).join(", "));

/** Dias inteiros desde uma data. */
export function daysSince(date: Date, now = Date.now()) {
  return Math.max(0, Math.floor((now - date.getTime()) / DAY_MS));
}

/**
 * Cartão de um cliente. Selos ganhos = unidades compradas em pedidos
 * confirmados que não usaram voucher; selos trocados = soma dos vouchers já
 * liberados.
 */
export async function getLoyaltyCard(customerId: string, client: Reader = db): Promise<LoyaltyCard> {
  const [items, rewards] = await Promise.all([
    client.orderItem.aggregate({
      where: { order: { customerId, status: { in: CONFIRMED_STATUSES }, reward: { is: null } } },
      _sum: { quantity: true },
    }),
    client.loyaltyReward.findMany({
      where: { customerId },
      select: { stamps: true, redeemedAt: true },
    }),
  ]);
  return loyaltyCard(
    items._sum.quantity ?? 0,
    rewards.reduce((sum, r) => sum + r.stamps, 0),
    rewards.filter((r) => !r.redeemedAt).length,
  );
}

/**
 * O cartão visto pela loja, a partir do WhatsApp digitado. Número que nunca
 * comprou e número inválido respondem igual a um cartão zerado, para a busca
 * não servir de jeito de descobrir quem é cliente.
 */
export async function getLoyaltyCardByPhone(phone: string): Promise<LoyaltyCard> {
  const normalized = normalizePhone(phone);
  if (!normalized) return EMPTY_CARD;
  const customer = await db.customer.findUnique({
    where: { phone: normalized },
    select: { id: true },
  });
  return customer ? getLoyaltyCard(customer.id) : EMPTY_CARD;
}

export type CustomerRow = {
  id: string;
  name: string;
  phone: string;
  createdAt: Date;
  /** Pedidos confirmados. */
  orders: number;
  /** Pedidos ainda aguardando confirmação. */
  pending: number;
  /** LTV: soma do que o cliente pagou nos pedidos confirmados. */
  spentCents: number;
  avgTicketCents: number;
  firstOrderAt: Date | null;
  lastOrderAt: Date | null;
  card: LoyaltyCard;
};

/**
 * Todos os clientes com as métricas já somadas no banco. Uma loja de bairro
 * tem centenas de clientes, não milhões: filtro e ordenação ficam para a
 * página, em memória.
 */
export async function listCustomers(): Promise<CustomerRow[]> {
  const rows = await db.$queryRaw<
    {
      id: string;
      name: string;
      phone: string;
      createdAt: Date;
      orders: number;
      pending: number;
      spentCents: number;
      earned: number;
      firstOrderAt: Date | null;
      lastOrderAt: Date | null;
      traded: number;
      vouchers: number;
    }[]
  >`
    SELECT c.id, c.name, c.phone, c."createdAt",
      COUNT(o.id) FILTER (WHERE o.status IN (${CONFIRMED_SQL}))::int AS "orders",
      COUNT(o.id) FILTER (WHERE o.status = 'PENDING')::int AS "pending",
      COALESCE(SUM(o."totalCents") FILTER (WHERE o.status IN (${CONFIRMED_SQL})), 0)::int AS "spentCents",
      COALESCE((
        SELECT SUM(i.quantity) FROM "OrderItem" i
        JOIN "Order" so ON so.id = i."orderId"
        WHERE so."customerId" = c.id AND so.status IN (${CONFIRMED_SQL})
          AND NOT EXISTS (SELECT 1 FROM "LoyaltyReward" sr WHERE sr."orderId" = so.id)
      ), 0)::int AS "earned",
      MIN(o."createdAt") FILTER (WHERE o.status IN (${CONFIRMED_SQL})) AS "firstOrderAt",
      MAX(o."createdAt") FILTER (WHERE o.status <> 'CANCELED') AS "lastOrderAt",
      COALESCE((SELECT SUM(lr.stamps) FROM "LoyaltyReward" lr WHERE lr."customerId" = c.id), 0)::int AS "traded",
      (SELECT COUNT(*) FROM "LoyaltyReward" lr
        WHERE lr."customerId" = c.id AND lr."redeemedAt" IS NULL)::int AS "vouchers"
    FROM "Customer" c
    LEFT JOIN "Order" o ON o."customerId" = c.id
    GROUP BY c.id
  `;

  return rows.map(({ earned, traded, vouchers, ...row }) => ({
    ...row,
    avgTicketCents: row.orders > 0 ? Math.round(row.spentCents / row.orders) : 0,
    card: loyaltyCard(earned, traded, vouchers),
  }));
}

/**
 * Ficha completa de um cliente: métricas, cartão, vouchers e pedidos. O
 * `cache` poupa a segunda leitura quando metadata e página pedem a mesma.
 */
export const getCustomerProfile = cache(async (id: string) => {
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      orders: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          number: true,
          status: true,
          totalCents: true,
          createdAt: true,
          items: { select: { quantity: true } },
          reward: { select: { id: true } },
        },
      },
      rewards: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          stamps: true,
          createdAt: true,
          redeemedAt: true,
          order: { select: { id: true, number: true } },
          issuedBy: { select: { name: true } },
        },
      },
    },
  });
  if (!customer) return null;

  const isConfirmed = (status: OrderStatus) => CONFIRMED_STATUSES.includes(status);
  const confirmed = customer.orders.filter((o) => isConfirmed(o.status));
  const spentCents = confirmed.reduce((sum, o) => sum + o.totalCents, 0);
  const newest = confirmed[0];
  const oldest = confirmed.at(-1);

  const topProducts = await db.orderItem.groupBy({
    by: ["productName"],
    where: { order: { customerId: id, status: { in: CONFIRMED_STATUSES } } },
    _sum: { quantity: true, totalCents: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: 5,
  });

  return {
    customer,
    orders: customer.orders,
    rewards: customer.rewards,
    card: loyaltyCard(
      confirmed
        .filter((o) => !o.reward)
        .reduce((sum, o) => sum + o.items.reduce((units, i) => units + i.quantity, 0), 0),
      customer.rewards.reduce((sum, r) => sum + r.stamps, 0),
      customer.rewards.filter((r) => !r.redeemedAt).length,
    ),
    metrics: {
      orders: confirmed.length,
      pending: customer.orders.filter((o) => o.status === "PENDING").length,
      spentCents,
      avgTicketCents: confirmed.length > 0 ? Math.round(spentCents / confirmed.length) : 0,
      firstOrderAt: oldest?.createdAt ?? null,
      lastOrderAt: customer.orders.find((o) => o.status !== "CANCELED")?.createdAt ?? null,
      /** Intervalo médio entre compras confirmadas, em dias. Precisa de duas. */
      everyDays:
        newest && oldest && confirmed.length >= 2
          ? Math.max(
              1,
              Math.round(
                (newest.createdAt.getTime() - oldest.createdAt.getTime()) /
                  DAY_MS /
                  (confirmed.length - 1),
              ),
            )
          : null,
    },
    topProducts: topProducts.map((p) => ({
      name: p.productName,
      quantity: p._sum.quantity ?? 0,
      totalCents: p._sum.totalCents ?? 0,
    })),
  };
});
