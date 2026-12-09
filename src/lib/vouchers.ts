import "server-only";
import { getLoyaltyCard } from "@/lib/customers";
import { db } from "@/lib/db";
import { LOYALTY_GOAL, LOYALTY_VOUCHER_CENTS } from "@/lib/loyalty";

/** Recusa com motivo para mostrar ao lojista. Qualquer outro erro é falha de banco. */
export class VoucherError extends Error {}

/**
 * Libera um voucher de R$ 100 para um cartão completo. É o passo manual do
 * programa: troca `LOYALTY_GOAL` selos por um voucher. A transação é
 * serializável para dois cliques seguidos não liberarem dois vouchers com os
 * mesmos selos.
 */
export async function issueVoucher(customerId: string, adminId: string | null) {
  return db.$transaction(
    async (tx) => {
      const card = await getLoyaltyCard(customerId, tx);
      if (card.stamps < LOYALTY_GOAL) {
        throw new VoucherError(`O cartão tem ${card.stamps} de ${LOYALTY_GOAL} selos`);
      }
      return tx.loyaltyReward.create({
        data: { customerId, stamps: LOYALTY_GOAL, issuedById: adminId },
      });
    },
    { isolationLevel: "Serializable" },
  );
}

/** Desfaz um voucher liberado por engano. Os selos voltam para o cartão. */
export async function revokeVoucher(rewardId: string) {
  const reward = await db.loyaltyReward.findUnique({ where: { id: rewardId } });
  if (!reward) throw new VoucherError("Voucher não encontrado");
  if (reward.redeemedAt || reward.orderId) {
    throw new VoucherError("Esse voucher já foi usado. Tire ele do pedido primeiro.");
  }
  await db.loyaltyReward.delete({ where: { id: rewardId } });
  return reward.customerId;
}

/**
 * Abate o voucher do cliente do valor do pedido: até `LOYALTY_VOUCHER_CENTS`,
 * nunca deixando o pedido negativo. Parte do valor que já está sendo cobrado,
 * então um ajuste feito antes no painel é respeitado. Usa o voucher mais
 * antigo. Retorna o id do cliente.
 */
export async function applyVoucher(orderId: string) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      customerId: true,
      totalCents: true,
      reward: { select: { id: true } },
    },
  });
  if (!order) throw new VoucherError("Pedido não encontrado");
  if (!order.customerId) throw new VoucherError("Pedido sem cliente identificado");
  if (order.status === "CANCELED") throw new VoucherError("O pedido está cancelado");
  if (order.reward) throw new VoucherError("Este pedido já usa um voucher");

  const customerId = order.customerId;
  await db.$transaction(async (tx) => {
    const voucher = await tx.loyaltyReward.findFirst({
      where: { customerId, redeemedAt: null, orderId: null },
      orderBy: { createdAt: "asc" },
    });
    if (!voucher) throw new VoucherError("O cliente não tem voucher liberado");

    // Só pega o voucher se ele ainda estiver livre: se outro clique chegou
    // antes, nada muda e a transação desiste.
    const claimed = await tx.loyaltyReward.updateMany({
      where: { id: voucher.id, redeemedAt: null, orderId: null },
      data: { orderId: order.id, redeemedAt: new Date() },
    });
    if (claimed.count === 0) throw new VoucherError("Esse voucher acabou de ser usado");

    // O desconto do voucher fica em `discountCents`: é dele que sai o valor
    // a devolver se o voucher for tirado do pedido.
    const voucherCents = Math.min(order.totalCents, LOYALTY_VOUCHER_CENTS);
    await tx.order.update({
      where: { id: order.id },
      data: {
        discountCents: voucherCents,
        couponCode: "FIDELIDADE",
        totalCents: order.totalCents - voucherCents,
      },
    });
  });
  return customerId;
}

/**
 * Devolve ao cliente o voucher usado num pedido e desfaz o desconto que ele
 * deu. Chamado ao tirar o voucher na mão, ao cancelar e ao excluir o pedido —
 * um pedido que não aconteceu não pode gastar o prêmio do cliente.
 *
 * Retorna o id do cliente dono do voucher, ou null se o pedido não usava um.
 */
export async function releaseOrderVoucher(orderId: string) {
  return db.$transaction(async (tx) => {
    const reward = await tx.loyaltyReward.findUnique({
      where: { orderId },
      select: { id: true, customerId: true },
    });
    if (!reward) return null;

    await tx.loyaltyReward.update({
      where: { id: reward.id },
      data: { orderId: null, redeemedAt: null },
    });

    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { totalCents: true, discountCents: true },
    });
    if (order) {
      await tx.order.update({
        where: { id: orderId },
        data: {
          discountCents: 0,
          couponCode: null,
          totalCents: order.totalCents + order.discountCents,
        },
      });
    }
    return reward.customerId;
  });
}
