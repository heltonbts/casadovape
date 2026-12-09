import Link from "next/link";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, StatCard, TableWrap, Td, Th } from "@/components/admin/ui";
import { daysSince, listCustomers, type CustomerRow } from "@/lib/customers";
import { LOYALTY_GOAL } from "@/lib/loyalty";
import { brl, cn, daysAgoLabel, formatDay, formatPhone, onlyDigits } from "@/lib/utils";

export const metadata = { title: "Clientes" };

const SORTS = {
  ltv: { label: "Maior gasto", compare: (a: CustomerRow, b: CustomerRow) => b.spentCents - a.spentCents },
  recentes: {
    label: "Comprou por último",
    compare: (a: CustomerRow, b: CustomerRow) =>
      (b.lastOrderAt?.getTime() ?? 0) - (a.lastOrderAt?.getTime() ?? 0),
  },
  pedidos: { label: "Mais pedidos", compare: (a: CustomerRow, b: CustomerRow) => b.orders - a.orders },
  selos: {
    label: "Mais selos",
    compare: (a: CustomerRow, b: CustomerRow) => b.card.stamps - a.card.stamps,
  },
} as const;

type SortKey = keyof typeof SORTS;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function ClientesPage(props: PageProps<"/admin/clientes">) {
  const sp = await props.searchParams;
  const q = (first(sp.q) ?? "").trim();
  const sortParam = first(sp.ordem);
  const sort: SortKey = sortParam && sortParam in SORTS ? (sortParam as SortKey) : "ltv";
  const onlyReady = first(sp.filtro) === "cartao";

  const all = await listCustomers();

  const buyers = all.filter((c) => c.orders > 0);
  const recurring = buyers.filter((c) => c.orders >= 2).length;
  const avgLtv =
    buyers.length > 0 ? Math.round(buyers.reduce((s, c) => s + c.spentCents, 0) / buyers.length) : 0;
  const readyCount = all.filter((c) => c.card.ready).length;

  const term = q.toLowerCase();
  const digits = onlyDigits(q);
  const rows = all
    .filter((c) => !onlyReady || c.card.ready)
    .filter(
      (c) =>
        !term ||
        c.name.toLowerCase().includes(term) ||
        (digits.length >= 3 && c.phone.includes(digits)),
    )
    .sort(SORTS[sort].compare);

  const href = (params: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    const merged = { q: q || undefined, ordem: sort, filtro: onlyReady ? "cartao" : undefined, ...params };
    for (const [key, value] of Object.entries(merged)) if (value) search.set(key, value);
    return `/admin/clientes?${search}`;
  };

  return (
    <>
      <PageHeader
        title="Clientes"
        description="Quem comprou pelo site, identificado pelo WhatsApp. O gasto conta só pedidos confirmados."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Clientes"
          value={String(all.length)}
          hint={`${buyers.length} com pedido confirmado`}
        />
        <StatCard
          label="Voltaram a comprar"
          value={String(recurring)}
          hint={
            buyers.length > 0
              ? `${Math.round((recurring / buyers.length) * 100)}% dos que compraram`
              : "Dois pedidos ou mais"
          }
          tone="accent"
        />
        <StatCard label="LTV médio" value={brl(avgLtv)} hint="Quanto cada cliente já gastou" />
        <StatCard
          label="Cartões completos"
          value={String(readyCount)}
          hint={readyCount > 0 ? "Voucher esperando liberação" : `${LOYALTY_GOAL} selos = voucher`}
          tone={readyCount > 0 ? "warning" : undefined}
        />
      </div>

      <div className="mb-4 mt-6 flex flex-wrap items-center gap-2">
        <form action="/admin/clientes" className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/35" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Nome ou WhatsApp"
            className="field pl-9"
            aria-label="Buscar cliente"
          />
          <input type="hidden" name="ordem" value={sort} />
          {onlyReady && <input type="hidden" name="filtro" value="cartao" />}
        </form>
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {(Object.keys(SORTS) as SortKey[]).map((key) => (
            <Chip key={key} href={href({ ordem: key })} active={sort === key}>
              {SORTS[key].label}
            </Chip>
          ))}
          <Chip href={href({ filtro: onlyReady ? "" : "cartao" })} active={onlyReady}>
            Cartão completo
            {readyCount > 0 && (
              <span className="rounded-md bg-amber-400/20 px-1.5 text-xs text-amber-200">
                {readyCount}
              </span>
            )}
          </Chip>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={all.length === 0 ? "Nenhum cliente ainda" : "Ninguém encontrado"}
          description={
            all.length === 0
              ? "Os clientes aparecem aqui quando fazem o primeiro pedido com o WhatsApp."
              : "Tente outro nome ou número."
          }
        />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <Th>Cliente</Th>
              <Th className="text-right">Pedidos</Th>
              <Th className="text-right">Total gasto</Th>
              <Th className="text-right">Ticket médio</Th>
              <Th>Último pedido</Th>
              <Th>Cartão</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-white/[0.02]">
                <Td>
                  <Link
                    href={`/admin/clientes/${c.id}`}
                    className="font-semibold text-white hover:text-brand-200"
                  >
                    {c.name}
                  </Link>
                  <span className="block text-xs text-white/35">{formatPhone(c.phone)}</span>
                </Td>
                <Td className="text-right">
                  {c.orders}
                  {c.pending > 0 && (
                    <span className="block text-xs text-amber-300/80">+{c.pending} aguardando</span>
                  )}
                </Td>
                <Td className="text-right font-semibold text-white">{brl(c.spentCents)}</Td>
                <Td className="text-right">{c.orders > 0 ? brl(c.avgTicketCents) : "—"}</Td>
                <Td>
                  {c.lastOrderAt ? (
                    <>
                      <span className="block">{formatDay(c.lastOrderAt)}</span>
                      <span className="text-xs text-white/35">
                        {daysAgoLabel(daysSince(c.lastOrderAt))}
                      </span>
                    </>
                  ) : (
                    <span className="text-white/35">—</span>
                  )}
                </Td>
                <Td>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-white/60">
                      {Math.min(c.card.stamps, c.card.goal)}/{c.card.goal}
                    </span>
                    {c.card.ready && <Badge tone="warning">Liberar voucher</Badge>}
                    {c.card.vouchers > 0 && (
                      <Badge tone="success">
                        {c.card.vouchers > 1 ? `${c.card.vouchers} vouchers` : "Voucher"}
                      </Badge>
                    )}
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </>
  );
}

function Chip({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm transition",
        active
          ? "border-brand-400 bg-brand-500/15 font-semibold text-brand-200"
          : "border-white/10 text-white/60 hover:border-white/25",
      )}
    >
      {children}
    </Link>
  );
}
