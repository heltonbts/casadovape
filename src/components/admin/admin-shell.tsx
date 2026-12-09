"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BellRing,
  Boxes,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutList,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  Tags,
  Ticket,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { logoutAction } from "@/app/actions/admin/auth";
import { useOrderAlerts, type AlertPermission } from "@/components/admin/order-alerts";
import type { AdminSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Visão geral", icon: LayoutDashboard, exact: true },
  { href: "/admin/pedidos", label: "Pedidos", icon: ShoppingCart },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
  { href: "/admin/financeiro", label: "Financeiro", icon: Wallet },
  { href: "/admin/produtos", label: "Produtos", icon: Package },
  { href: "/admin/listas", label: "Listas da loja", icon: LayoutList },
  { href: "/admin/estoque", label: "Estoque", icon: Boxes },
  { href: "/admin/categorias", label: "Categorias e marcas", icon: Tags },
  { href: "/admin/cupons", label: "Cupons", icon: Ticket },
  { href: "/admin/banners", label: "Banners", icon: ImageIcon },
  { href: "/admin/config", label: "Configurações", icon: Settings },
];

export function AdminShell({
  session,
  children,
}: {
  session: AdminSession;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const alerts = useOrderAlerts();

  const nav = (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
              active
                ? "bg-brand-500/15 font-semibold text-brand-200"
                : "text-white/55 hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon size={17} />
            {label}
            {href === "/admin/pedidos" && !!alerts.pending && (
              <span
                className="ml-auto rounded-md bg-amber-400/20 px-1.5 text-xs font-semibold text-amber-200"
                title="Pedidos aguardando"
              >
                {alerts.pending}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      {/* --------------------------------------------------- sidebar (lg+) */}
      <aside className="fixed inset-y-0 hidden w-64 flex-col border-r border-white/8 bg-ink-900/80 p-4 backdrop-blur-xl lg:flex">
        <Link href="/admin" className="mb-6 flex items-center gap-2 px-2">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500">
            <Zap size={17} className="text-white" fill="currentColor" />
          </span>
          <span className="font-black text-white">Painel</span>
        </Link>

        {nav}

        <div className="mt-auto space-y-1 border-t border-white/8 pt-4">
          <AlertsButton permission={alerts.permission} onEnable={alerts.enable} />
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/55 hover:bg-white/5 hover:text-white"
          >
            <ExternalLink size={17} /> Ver a loja
          </Link>
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium text-white">{session.name}</p>
            <p className="truncate text-xs text-white/40">{session.email}</p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/55 hover:bg-red-500/10 hover:text-red-300"
            >
              <LogOut size={17} /> Sair
            </button>
          </form>
        </div>
      </aside>

      {/* ------------------------------------------------------------ mobile */}
      <div className="flex min-w-0 flex-1 flex-col lg:ml-64">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/8 bg-ink-950/85 px-4 backdrop-blur-xl lg:hidden">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu do painel"
            className="grid size-10 place-items-center rounded-xl text-white/70 hover:bg-white/5"
          >
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>
          <span className="font-bold text-white">Painel</span>
          <div className="ml-auto flex items-center gap-1">
            <AlertsButton permission={alerts.permission} onEnable={alerts.enable} compact />
            <Link
              href="/admin/pedidos?status=PENDING"
              aria-label={`${alerts.pending ?? 0} pedidos aguardando`}
              className="relative grid size-10 place-items-center rounded-xl text-white/70 hover:bg-white/5"
            >
              <ShoppingCart size={19} />
              {!!alerts.pending && (
                <span className="absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-ink-950">
                  {alerts.pending}
                </span>
              )}
            </Link>
          </div>
        </header>

        {open && (
          <div className="border-b border-white/8 bg-ink-900 p-4 lg:hidden">
            {nav}
            <form action={logoutAction} className="mt-2 border-t border-white/8 pt-2">
              <button
                type="submit"
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/55"
              >
                <LogOut size={17} /> Sair
              </button>
            </form>
          </div>
        )}

        <main className="min-w-0 flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

/**
 * Liga os avisos de pedido novo. O clique é o gesto que o navegador exige
 * para tocar som e pedir permissão de notificação.
 */
function AlertsButton({
  permission,
  onEnable,
  compact = false,
}: {
  permission: AlertPermission;
  onEnable: () => void;
  compact?: boolean;
}) {
  const on = permission === "granted";
  const label = on ? "Avisos de pedido ligados" : "Ligar avisos de pedido";

  if (compact) {
    return (
      <button
        type="button"
        onClick={onEnable}
        aria-label={label}
        title={label}
        className={cn(
          "grid size-10 place-items-center rounded-xl hover:bg-white/5",
          on ? "text-emerald-300" : "text-white/70",
        )}
      >
        {on ? <BellRing size={19} /> : <Bell size={19} />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onEnable}
      title={on ? "Clique para ouvir o som de teste" : undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition hover:bg-white/5",
        on ? "text-emerald-300" : "text-amber-200 hover:text-white",
      )}
    >
      {on ? <BellRing size={17} /> : <Bell size={17} />}
      {label}
    </button>
  );
}
