import Link from "next/link";
import { ArrowRight, BadgeCheck, Gift, ShieldCheck, Sparkles, Truck, Zap } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { ProductCard } from "@/components/store/product-card";
import { getAllProducts, getBanners, getCategories, type ProductCardData } from "@/lib/catalog";
import { getHomeCollections } from "@/lib/collections";
import { LOYALTY_GOAL, VOUCHER_LABEL } from "@/lib/loyalty";
import { getSettings } from "@/lib/settings";

export default async function HomePage() {
  const [settings, banners, categories, collections, products] = await Promise.all([
    getSettings(),
    getBanners(),
    getCategories(),
    getHomeCollections(),
    getAllProducts(),
  ]);

  const hero = banners[0];

  return (
    <div className="mx-auto max-w-7xl px-4">
      {/* ------------------------------------------------------------- hero */}
      <section className="py-10 lg:py-16">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-400/25 bg-brand-500/10 px-3 py-1 text-xs font-medium text-brand-200">
            <Sparkles size={13} /> Loja oficial · produtos originais
          </span>

          <h1 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl">
            {hero?.title ?? "Os melhores pods da região, com entrega rápida"}
          </h1>

          <p className="mt-4 max-w-xl text-base text-white/55 sm:text-lg">
            {hero?.subtitle ??
              settings.tagline ??
              "Pods e vapes originais com frete grátis em Aracati. Pedido fechado no WhatsApp."}
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href={hero?.linkUrl ?? "/produtos"} size="lg">
              {hero?.ctaLabel ?? "Ver produtos"} <ArrowRight size={17} />
            </ButtonLink>
            <ButtonLink href="/produtos?ordem=novidades" variant="outline" size="lg">
              Novidades
            </ButtonLink>
          </div>

          <dl className="mt-10 grid max-w-xl grid-cols-2 sm:grid-cols-4 gap-4 border-t border-white/8 pt-6">
            {[
              { icon: Truck, label: "Entrega", value: "Aracati" },
              { icon: BadgeCheck, label: "Produtos", value: "Originais" },
              { icon: ShieldCheck, label: "Garantia", value: "24 horas" },
              { icon: Zap, label: "Pagamento", value: "Pix na hora" },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label}>
                <Icon size={17} className="text-accent-400" />
                <dt className="mt-2 text-xs text-white/40">{label}</dt>
                <dd className="text-sm font-semibold text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

      </section>

      {/* ----------------------------------------------- listas da loja
          Vêm antes de tudo: é a vitrine que o dono montou à mão no painel,
          na ordem que ele definiu lá. */}
      {collections.map((collection, index) => (
        <Section
          key={collection.id}
          title={collection.name}
          subtitle={collection.subtitle ?? undefined}
          href={`/lista/${collection.slug}`}
          linkLabel={
            collection.total > collection.products.length
              ? `Ver os ${collection.total} →`
              : "Ver a lista →"
          }
        >
          <ProductGrid products={collection.products} priority={index === 0} />
        </Section>
      ))}

      {/* ------------------------------------------------------- categorias */}
      {categories.length > 1 && (
        <section className="py-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/produtos?categoria=${c.slug}`}
                className="surface group p-5 transition hover:border-brand-400/50"
              >
                <h3 className="text-sm font-bold text-white group-hover:text-brand-200">{c.name}</h3>
                <p className="mt-1 text-xs text-white/40">{c._count.products} produtos</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* --------------------------------------------------------- catálogo */}
      <Section
        title="Todos os produtos"
        subtitle={`${products.length} ${products.length === 1 ? "produto disponível" : "produtos disponíveis"}`}
        href="/produtos"
        linkLabel="Buscar e filtrar →"
      >
        <ProductGrid products={products} priority={collections.length === 0} />
      </Section>

      {/* ----------------------------------------------- frete e fidelidade */}
      <section className="my-8 grid gap-4 md:grid-cols-2">
        <div className="surface flex flex-col items-center gap-3 bg-gradient-to-r from-brand-600/20 to-accent-500/10 p-8 text-center">
          <Truck className="text-accent-300" />
          <h2 className="text-xl font-bold text-white">Frete grátis em Aracati</h2>
          <p className="text-sm text-white/50">
            Sem valor mínimo. É só fechar o pedido pelo WhatsApp.
          </p>
        </div>
        <Link
          href="/fidelidade"
          className="surface group flex flex-col items-center gap-3 bg-gradient-to-r from-accent-500/10 to-brand-600/20 p-8 text-center transition hover:border-accent-400/50"
        >
          <Gift className="text-accent-300" />
          <h2 className="text-xl font-bold text-white">Cartão fidelidade</h2>
          <p className="text-sm text-white/50">
            Coloque seu WhatsApp ao finalizar: cada produto vale um selo. Com {LOYALTY_GOAL}, você
            ganha um voucher de {VOUCHER_LABEL}.
          </p>
          <span className="text-sm font-medium text-accent-300 group-hover:text-white">
            Ver meu cartão →
          </span>
        </Link>
      </section>
    </div>
  );
}

function Section({
  title,
  subtitle,
  href,
  linkLabel = "Ver todos →",
  children,
}: {
  title: string;
  subtitle?: string;
  href: string;
  linkLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="py-8">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black tracking-tight text-white">{title}</h2>
          {subtitle && <p className="text-sm text-white/45">{subtitle}</p>}
        </div>
        <Link
          href={href}
          className="shrink-0 text-sm font-medium text-brand-200 hover:text-white"
        >
          {linkLabel}
        </Link>
      </div>
      {children}
    </section>
  );
}

function ProductGrid({
  products,
  priority,
}: {
  products: ProductCardData[];
  priority?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={priority && i < 5} />
      ))}
    </div>
  );
}
