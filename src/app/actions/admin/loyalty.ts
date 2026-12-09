"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import {
  applyVoucher,
  issueVoucher,
  releaseOrderVoucher,
  revokeVoucher,
  VoucherError,
} from "@/lib/vouchers";

export type LoyaltyActionResult = { ok: true } | { ok: false; error: string };

function failure(error: unknown, fallback: string): LoyaltyActionResult {
  if (!(error instanceof VoucherError)) console.error("[fidelidade]", error);
  return { ok: false, error: error instanceof VoucherError ? error.message : fallback };
}

function revalidateCustomer(customerId: string, orderId?: string) {
  revalidatePath("/admin/clientes");
  revalidatePath(`/admin/clientes/${customerId}`);
  if (orderId) {
    revalidatePath("/admin/pedidos");
    revalidatePath(`/admin/pedidos/${orderId}`);
    revalidatePath("/admin");
  }
}

export async function issueVoucherAction(customerId: string): Promise<LoyaltyActionResult> {
  const admin = await requireAdmin();
  try {
    await issueVoucher(customerId, admin.id);
  } catch (error) {
    return failure(error, "Não deu para liberar agora. Tente de novo.");
  }
  revalidateCustomer(customerId);
  return { ok: true };
}

export async function revokeVoucherAction(rewardId: string): Promise<LoyaltyActionResult> {
  await requireAdmin();
  try {
    revalidateCustomer(await revokeVoucher(rewardId));
  } catch (error) {
    return failure(error, "Não deu para desfazer o voucher. Tente de novo.");
  }
  return { ok: true };
}

export async function applyVoucherAction(orderId: string): Promise<LoyaltyActionResult> {
  await requireAdmin();
  try {
    revalidateCustomer(await applyVoucher(orderId), orderId);
  } catch (error) {
    return failure(error, "Não deu para aplicar o voucher. Tente de novo.");
  }
  return { ok: true };
}

export async function removeVoucherAction(orderId: string): Promise<LoyaltyActionResult> {
  await requireAdmin();
  const customerId = await releaseOrderVoucher(orderId);
  if (!customerId) return { ok: false, error: "Este pedido não usa voucher" };
  revalidateCustomer(customerId, orderId);
  return { ok: true };
}
