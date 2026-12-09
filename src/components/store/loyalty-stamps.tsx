import { Check, Gift } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Os selos do cartão fidelidade desenhados como num cartão de papel. Sem
 * estado nem efeito, para servir à loja e ao painel.
 *
 * `adding` marca os selos que o pedido em andamento vai valer.
 */
export function LoyaltyStamps({
  stamps,
  goal,
  adding = 0,
  className,
}: {
  stamps: number;
  goal: number;
  adding?: number;
  className?: string;
}) {
  const filled = Math.min(stamps, goal);

  return (
    <div
      role="img"
      aria-label={`${filled} de ${goal} selos`}
      className={cn("grid grid-cols-5 gap-2", className)}
    >
      {Array.from({ length: goal }, (_, i) => {
        const done = i < filled;
        const next = i >= filled && i < filled + adding;
        const last = i === goal - 1;
        return (
          <span
            key={i}
            className={cn(
              "grid aspect-square place-items-center rounded-full border text-xs font-bold transition",
              done && "border-accent-400 bg-accent-400 text-ink-950 shadow-md shadow-accent-500/20",
              next && "animate-pulse border-dashed border-accent-400/70 bg-accent-400/10 text-accent-300",
              !done && !next && "border-white/12 bg-white/[0.03] text-white/25",
            )}
          >
            {done ? (
              <Check size={16} strokeWidth={3} />
            ) : next ? (
              "+1"
            ) : last ? (
              <Gift size={15} />
            ) : (
              i + 1
            )}
          </span>
        );
      })}
    </div>
  );
}
