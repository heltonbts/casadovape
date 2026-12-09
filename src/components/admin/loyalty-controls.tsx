"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gift, Loader2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  applyVoucherAction,
  issueVoucherAction,
  removeVoucherAction,
  revokeVoucherAction,
  type LoyaltyActionResult,
} from "@/app/actions/admin/loyalty";
import { VOUCHER_LABEL } from "@/lib/loyalty";

function useLoyaltyAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<LoyaltyActionResult>, success: string) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(success);
      router.refresh();
    });
  return { pending, run };
}

/** Troca os selos de um cartão completo por um voucher de R$ 100. */
export function IssueVoucherButton({ customerId }: { customerId: string }) {
  const { pending, run } = useLoyaltyAction();
  return (
    <Button
      type="button"
      variant="accent"
      size="sm"
      disabled={pending}
      onClick={() => run(() => issueVoucherAction(customerId), `Voucher de ${VOUCHER_LABEL} liberado`)}
    >
      {pending ? <Loader2 size={14} className="animate-spin" /> : <Gift size={14} />}
      Liberar voucher
    </Button>
  );
}

/** Desfaz um voucher ainda não usado; os selos voltam para o cartão. */
export function RevokeVoucherButton({ rewardId }: { rewardId: string }) {
  const { pending, run } = useLoyaltyAction();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => run(() => revokeVoucherAction(rewardId), "Voucher desfeito, selos devolvidos")}
      className="inline-flex items-center gap-1 text-xs text-white/40 hover:text-red-300 disabled:opacity-50"
    >
      {pending ? <Loader2 size={12} className="animate-spin" /> : <Undo2 size={12} />}
      Desfazer
    </button>
  );
}

/** Abate o voucher do cliente do valor do pedido. */
export function ApplyVoucherButton({ orderId }: { orderId: string }) {
  const { pending, run } = useLoyaltyAction();
  return (
    <Button
      type="button"
      variant="accent"
      size="sm"
      disabled={pending}
      onClick={() => run(() => applyVoucherAction(orderId), `Voucher de ${VOUCHER_LABEL} aplicado no pedido`)}
    >
      {pending ? <Loader2 size={14} className="animate-spin" /> : <Gift size={14} />}
      Usar voucher neste pedido
    </Button>
  );
}

/** Tira o voucher do pedido e devolve o valor que ele tinha abatido. */
export function RemoveVoucherButton({ orderId }: { orderId: string }) {
  const { pending, run } = useLoyaltyAction();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => run(() => removeVoucherAction(orderId), "Voucher devolvido ao cliente")}
    >
      {pending ? <Loader2 size={14} className="animate-spin" /> : <Undo2 size={14} />}
      Tirar voucher
    </Button>
  );
}
