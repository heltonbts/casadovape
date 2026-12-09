import "dotenv/config";
import { createWhatsappOrder, lookupLoyaltyCard } from "@/app/actions/checkout";
import { getCustomerProfile, getLoyaltyCard, listCustomers } from "@/lib/customers";
import { db } from "@/lib/db";
import { LOYALTY_GOAL } from "@/lib/loyalty";
import { setOrderStatus } from "@/lib/stock";
import {
  applyVoucher,
  issueVoucher,
  releaseOrderVoucher,
  revokeVoucher,
  VoucherError,
} from "@/lib/vouchers";

/**
 * Teste de integração do cliente pelo WhatsApp e do cartão fidelidade.
 * Faz pedidos com um número descartável, confirma, libera e usa voucher,
 * confere selos e LTV a cada passo, e no fim apaga tudo o que criou (e
 * devolve o estoque que a confirmação tirou).
 *
 * Os pedidos de teste consomem números de pedido. Rode num banco de testes.
 * Uso: npm run test:loyalty
 */

function check(condition: unknown, message: string) {
  if (!condition) throw new Error(`FALHOU: ${message}`);
  console.log(`ok  ${message}`);
}

async function rejects(promise: Promise<unknown>, message: string) {
  try {
    await promise;
  } catch (error) {
    check(error instanceof VoucherError, `${message} (${(error as Error).message})`);
    return;
  }
  throw new Error(`FALHOU: ${message} — não recusou`);
}

async function main() {
  const admin = await db.adminUser.findFirstOrThrow();
  const variant = await db.productVariant.findFirstOrThrow({
    where: { active: true, stock: { gte: 2 }, product: { active: true, isCombo: false } },
  });
  const items = [{ variantId: variant.id, quantity: 1 }];

  const local = `119${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  const typed = `+55 (${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  const orderIds: string[] = [];
  let customerId: string | null = null;

  const order = async (input: { name: string; phone: string; useVoucher?: boolean }) => {
    const result = await createWhatsappOrder({
      customerName: input.name,
      customerPhone: input.phone,
      useVoucher: input.useVoucher,
      items,
    });
    if (!result.ok) throw new Error(`pedido recusado: ${result.error}`);
    orderIds.push(result.orderId);
    return db.order.findUniqueOrThrow({ where: { id: result.orderId } });
  };

  /** Pedido já entregue, sem itens: vale selo sem mexer em estoque. */
  const deliveredOrders = async (count: number, totalCents: number) => {
    for (let i = 0; i < count; i++) {
      const created = await db.order.create({
        data: {
          customerId,
          customerName: "Teste Fidelidade",
          customerPhone: local,
          status: "DELIVERED",
          subtotalCents: totalCents,
          totalCents,
        },
      });
      orderIds.push(created.id);
    }
  };

  try {
    check((await lookupLoyaltyCard(typed)).stamps === 0, "número que nunca comprou mostra cartão zerado");

    const invalid = await createWhatsappOrder({ customerName: "Teste", customerPhone: "1234", items });
    check(!invalid.ok, "WhatsApp sem DDD é recusado");

    const first = await order({ name: "Teste Fidelidade", phone: typed });
    customerId = first.customerId;
    check(customerId, "pedido cria o cliente pelo WhatsApp");
    check(first.customerPhone === local, `telefone salvo só com dígitos, sem 55 (${first.customerPhone})`);

    const second = await order({ name: "Teste Renomeado", phone: local, useVoucher: true });
    check(second.customerId === customerId, "mesmo número cai no mesmo cliente");
    check(second.notes === null, "pedir voucher sem ter voucher não anota nada");
    const renamed = await db.customer.findUniqueOrThrow({ where: { id: customerId! } });
    check(renamed.name === "Teste Renomeado", "nome do cliente acompanha o último pedido");

    check((await getLoyaltyCard(customerId!)).stamps === 0, "pedido aguardando não vale selo");

    await setOrderStatus(first.id, "PAID", admin.id);
    await setOrderStatus(second.id, "DELIVERED", admin.id);
    check((await getLoyaltyCard(customerId!)).stamps === 2, "pedido confirmado vale selo");

    await deliveredOrders(LOYALTY_GOAL - 2, 5000);
    let card = await getLoyaltyCard(customerId!);
    check(card.stamps === LOYALTY_GOAL && card.ready, `${LOYALTY_GOAL} pedidos completam o cartão`);
    check((await lookupLoyaltyCard(typed)).ready, "a loja enxerga o cartão completo pelo número");

    const expectedSpent = first.totalCents + second.totalCents + (LOYALTY_GOAL - 2) * 5000;
    const row = (await listCustomers()).find((c) => c.id === customerId);
    check(row?.orders === LOYALTY_GOAL, "lista conta os pedidos confirmados");
    check(row?.spentCents === expectedSpent, `LTV na lista soma os confirmados (${row?.spentCents})`);
    check(row?.card.ready, "lista marca o cartão como completo");
    check(row?.lastOrderAt, "lista traz o último pedido");

    const reward = await issueVoucher(customerId!, admin.id);
    card = await getLoyaltyCard(customerId!);
    check(card.stamps === 0 && card.vouchers === 1, "liberar voucher troca os selos por 1 voucher");
    await rejects(issueVoucher(customerId!, admin.id), "não libera segundo voucher sem selos");

    await revokeVoucher(reward.id);
    card = await getLoyaltyCard(customerId!);
    check(card.stamps === LOYALTY_GOAL && card.vouchers === 0, "desfazer devolve os selos");
    await issueVoucher(customerId!, admin.id);

    const third = await order({ name: "Teste Renomeado", phone: local, useVoucher: true });
    check(third.notes?.includes("voucher"), "pedido marcado para usar o voucher leva o recado");

    await applyVoucher(third.id);
    let paid = await db.order.findUniqueOrThrow({ where: { id: third.id } });
    check(paid.totalCents === paid.shippingCents, "voucher zera o valor dos itens");
    check(paid.discountCents === paid.subtotalCents, "o desconto do voucher é o subtotal");
    await rejects(applyVoucher(third.id), "não aplica dois vouchers no mesmo pedido");
    check((await getLoyaltyCard(customerId!)).vouchers === 0, "voucher aplicado sai do saldo");

    await setOrderStatus(third.id, "DELIVERED", admin.id);
    card = await getLoyaltyCard(customerId!);
    check(card.stamps === 0, "pedido pago com voucher não vale selo");
    const profile = await getCustomerProfile(customerId!);
    check(profile?.metrics.spentCents === expectedSpent, "pedido do voucher não soma no LTV");
    check(profile?.metrics.orders === LOYALTY_GOAL + 1, "ficha conta o pedido do voucher como pedido");

    await setOrderStatus(third.id, "CANCELED", admin.id);
    await releaseOrderVoucher(third.id);
    paid = await db.order.findUniqueOrThrow({ where: { id: third.id } });
    card = await getLoyaltyCard(customerId!);
    check(card.vouchers === 1, "cancelar o pedido devolve o voucher");
    check(paid.totalCents === paid.subtotalCents && paid.discountCents === 0, "e desfaz o desconto");

    await deliveredOrders(LOYALTY_GOAL, 3000);
    const race = await Promise.allSettled([
      issueVoucher(customerId!, admin.id),
      issueVoucher(customerId!, admin.id),
    ]);
    check(
      race.filter((r) => r.status === "fulfilled").length === 1,
      "dois cliques seguidos liberam um voucher só",
    );
    check((await getLoyaltyCard(customerId!)).vouchers === 2, "cliente fica com 2 vouchers");
  } finally {
    for (const id of orderIds) {
      const o = await db.order.findUnique({ where: { id } });
      if (o?.stockApplied) await setOrderStatus(id, "CANCELED", admin.id);
    }
    await db.order.deleteMany({ where: { id: { in: orderIds } } });
    if (customerId) await db.customer.delete({ where: { id: customerId } });
    console.log("limpeza feita");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
