import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Gift, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, StatCard, TableWrap, Td, Th } from "@/components/admin/ui";
import { IssueVoucherButton, RevokeVoucherButton } from "@/components/admin/loyalty-controls";
import { LoyaltyStamps } from "@/components/store/loyalty-stamps";
import { daysSince, getCustomerProfile } from "@/lib/customers";
import { VOUCHER_LABEL } from "@/lib/loyalty";
import { ORDER_STATUS } from "@/lib/order-labels";
import { getSettings } from "@/lib/settings";
import { brl, daysAgoLabel, formatDate, formatDay, formatPhone, whatsappLink } from "@/lib/utils";

export async function generateMetadata(props: PageProps<"/admin/clientes/[id]">) {
  const { id } = await props.params;
  const profile = await getCustomerProfile(id);
  return { title: profile?.customer.name ?? "Cliente" };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function ClienteAdminPage(props: PageProps<"/admin/clientes/[id]">) {
  const { id } = await props.params;
  const [profile, settings] = await Promise.all([getCustomerProfile(id), getSettings()]);
  if (!profile) notFound();

  const { customer, card, metrics, orders, rewards, topProducts } = profile;
  const firstName = customer.name.split(" ")[0];
  const hello = `Olá, ${firstName}! Aqui é da ${settings.storeName}.`;
  const voucherMessage = `Olá, ${firstName}! Seu cartão fidelidade da ${settings.storeName} completou ${card.goal} selos e seu voucher de ${VOUCHER_LABEL} está liberado. É só marcar "usar meu voucher" no próximo pedido pelo site.`;

  return (
    <>
      <Link
        href="/admin/clientes"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-white/45 hover:text-white"
      >
        <ArrowLeft size={15} /> Voltar aos clientes
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">{customer.name}</h1>
          <p className="mt-1 text-sm text-white/45">
            {formatPhone(customer.phone)} · cliente desde {formatDay(customer.createdAt)}
          </p>
        </div>
        <ButtonLink
          href={whatsappLink(customer.phone, hello)}
          target="_blank"
          rel="noopener noreferrer"
          variant="whatsapp"
          size="sm"
        >
          <MessageCircle size={14} /> Chamar no WhatsApp
        </ButtonLink>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total gasto (LTV)"
          value={brl(metrics.spentCents)}
          hint={`${metrics.orders} ${metrics.orders === 1 ? "pedido confirmado" : "pedidos confirmados"}`}
          tone="accent"
        />
        <StatCard
          label="Ticket médio"
          value={metrics.orders > 0 ? brl(metrics.avgTicketCents) : "—"}
          hint={metrics.pending > 0 ? `${metrics.pending} aguardando confirmação` : undefined}
        />
        <StatCard
          label="Último pedido"
          value={metrics.lastOrderAt ? daysAgoLabel(daysSince(metrics.lastOrderAt)) : "—"}
          hint={metrics.lastOrderAt ? formatDate(metrics.lastOrderAt) : "Ainda não comprou"}
        />
        <StatCard
          label="Frequência"
          value={metrics.everyDays ? `a cada ${metrics.everyDays} ${metrics.everyDays === 1 ? "dia" : "dias"}` : "—"}
          hint={
            metrics.firstOrderAt
              ? `Primeira compra em ${formatDay(metrics.firstOrderAt)}`
              : "Precisa de duas compras"
          }
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr] xl:items-start">
        <section>
          <h2 className="mb-3 font-bold text-white">Pedidos</h2>
          {orders.length === 0 ? (
            <EmptyState title="Nenhum pedido" description="Os pedidos deste cliente aparecem aqui." />
          ) : (
            <TableWrap>
              <thead>
                <tr>
                  <Th>Pedido</Th>
                  <Th>Itens</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Total</Th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const status = ORDER_STATUS[order.status];
                  return (
                    <tr key={order.id} className="hover:bg-white/[0.02]">
                      <Td>
                        <Link
                          href={`/admin/pedidos/${order.id}`}
                          className="font-semibold text-white hover:text-brand-200"
                        >
                          #{order.number}
                        </Link>
                        <span className="block text-xs text-white/35">
                          {formatDate(order.createdAt)}
                        </span>
                      </Td>
                      <Td>
                        <span className="text-xs text-white/60">
                          {plural(order.items.reduce((sum, i) => sum + i.quantity, 0), "item", "itens")}
                        </span>
                      </Td>
                      <Td>
                        <span className="flex flex-wrap gap-1.5">
                          <Badge tone={status.tone}>{status.label}</Badge>
                          {order.reward && <Badge tone="success">Voucher</Badge>}
                        </span>
                      </Td>
                      <Td className="text-right font-semibold text-white">
                        {brl(order.totalCents)}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
          )}
        </section>

        <div className="space-y-6">
          <section className="surface p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 font-bold text-white">
                <Gift size={17} className="text-accent-300" /> Cartão fidelidade
              </h2>
              <span className="text-sm font-semibold text-accent-300">
                {Math.min(card.stamps, card.goal)}/{card.goal}
              </span>
            </div>
            <LoyaltyStamps stamps={card.stamps} goal={card.goal} className="max-w-xs" />

            {card.ready ? (
              <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-400/5 p-3.5">
                <p className="text-sm text-amber-200">
                  {card.stamps > card.goal
                    ? `Cartão completo (+${card.stamps - card.goal} selos sobrando).`
                    : "Cartão completo."}{" "}
                  Libere o voucher de {VOUCHER_LABEL} e avise o cliente.
                </p>
                <div className="mt-3">
                  <IssueVoucherButton customerId={customer.id} />
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-white/45">
                Faltam {card.goal - card.stamps} {card.goal - card.stamps === 1 ? "selo" : "selos"}.
                Cada produto de pedido confirmado vale um; pedido com voucher não conta.
              </p>
            )}

            {rewards.length > 0 && (
              <ul className="mt-5 divide-y divide-white/5 border-t border-white/8 text-sm">
                {rewards.map((reward) => (
                  <li key={reward.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span>
                      <span className="block text-white/80">
                        Voucher {VOUCHER_LABEL} · {formatDay(reward.createdAt)}
                      </span>
                      <span className="text-xs text-white/35">
                        {reward.issuedBy ? `Liberado por ${reward.issuedBy.name}` : "Liberado"}
                      </span>
                    </span>
                    {reward.order ? (
                      <Link
                        href={`/admin/pedidos/${reward.order.id}`}
                        className="text-xs text-emerald-300 hover:text-white"
                      >
                        Usado no #{reward.order.number}
                      </Link>
                    ) : reward.redeemedAt ? (
                      <span className="text-xs text-white/35">Usado</span>
                    ) : (
                      <span className="flex items-center gap-3">
                        <Badge tone="success">Disponível</Badge>
                        <RevokeVoucherButton rewardId={reward.id} />
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {card.vouchers > 0 && (
              <ButtonLink
                href={whatsappLink(customer.phone, voucherMessage)}
                target="_blank"
                rel="noopener noreferrer"
                variant="outline"
                size="sm"
                className="mt-4"
              >
                <MessageCircle size={14} /> Avisar do voucher
              </ButtonLink>
            )}
          </section>

          {topProducts.length > 0 && (
            <section className="surface p-5">
              <h2 className="mb-3 font-bold text-white">Mais comprados</h2>
              <ul className="space-y-2.5 text-sm">
                {topProducts.map((product) => (
                  <li key={product.name} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-white/80">{product.name}</span>
                    <span className="shrink-0 text-xs text-white/45">
                      {product.quantity} un · {brl(product.totalCents)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
