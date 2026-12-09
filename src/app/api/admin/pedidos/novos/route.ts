import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * O que o painel consulta a cada poucos segundos para avisar de pedido novo.
 * Sem `after`, responde só o número do último pedido (o ponto de partida de
 * quem acabou de abrir o painel); com `after`, devolve os pedidos que vieram
 * depois dele. `pending` alimenta o contador ao lado de "Pedidos".
 */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Sessão expirada" }, { status: 401 });

  const raw = new URL(request.url).searchParams.get("after");
  const after = raw === null ? null : Number.parseInt(raw, 10);
  const valid = after !== null && Number.isInteger(after) && after >= 0;

  const [latest, pending, fresh] = await Promise.all([
    db.order.findFirst({ orderBy: { number: "desc" }, select: { number: true } }),
    db.order.count({ where: { status: "PENDING" } }),
    valid
      ? db.order.findMany({
          where: { number: { gt: after } },
          orderBy: { number: "asc" },
          take: 10,
          select: {
            id: true,
            number: true,
            customerName: true,
            totalCents: true,
            items: { select: { quantity: true } },
          },
        })
      : [],
  ]);

  return Response.json(
    {
      latest: latest?.number ?? 0,
      pending,
      orders: fresh.map(({ items, ...order }) => ({
        ...order,
        units: items.reduce((sum, i) => sum + i.quantity, 0),
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
