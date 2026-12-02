import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Copy, Database, Gem, KeyRound, Layers, Link2, Scale } from 'lucide-react';
import { SHOP_CONFIG } from '@/lib/config';
import { ORDER_STATUSES, ORDER_STATUS_META } from '@/lib/order-status';
import { RELATIONSHIPS, getDatabaseSchema, type SchemaField } from '@/lib/schema-diagram';
import { COLLECTION_COLORS, SchemaDiagram } from '@/components/SchemaDiagram';

export const metadata: Metadata = {
  title: `Database Structure — ${SHOP_CONFIG.shopName}`,
  description: 'Visual overview of the MongoDB collections, fields, data types and relationships.',
};

function constraintText(f: SchemaField): string[] {
  const out: string[] = [];
  if (f.isPrimaryKey) out.push('Primary key');
  if (f.refCollection) out.push(`→ ${f.refCollection}._id`);
  if (f.unique && !f.isPrimaryKey) out.push('Unique');
  if (f.auto && !f.isPrimaryKey) out.push('Automatic');
  else if (!f.auto) out.push(f.required ? 'Required' : 'Optional');
  if (f.min !== null && f.max !== null) out.push(`${f.min} – ${f.max}`);
  else if (f.min !== null) out.push(`≥ ${f.min}`);
  if (f.defaultValue !== null) out.push(`default ${f.defaultValue}`);
  if (f.indexed && !f.isPrimaryKey) out.push('Indexed');
  return out;
}

export default function DatabasePage() {
  const collections = getDatabaseSchema();
  const totalFields = collections.reduce((n, c) => n + c.fields.length, 0);

  return (
    <div className="min-h-screen bg-[#faf8f4] text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-700 text-amber-50">
              <Gem className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-semibold">{SHOP_CONFIG.shopName}</span>
              <span className="block text-xs text-stone-500">Jewelry CRM &amp; Automation</span>
            </span>
          </Link>
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 sm:flex">
            <Database className="h-3.5 w-3.5" /> MongoDB Atlas
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6">
        {/* Intro */}
        <section>
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">Database structure</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            How the shop’s data is organised
          </h1>
          <p className="mt-3 max-w-3xl text-stone-600">
            All information is stored in a secure MongoDB database made of{' '}
            <strong>{collections.length} collections</strong> (similar to tables). Each collection holds one kind
            of record, and records are linked to each other by ID — so every order knows its customer, its
            items and any old gold traded in.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Collections', value: collections.length },
              { label: 'Fields in total', value: totalFields },
              { label: 'Relationships', value: RELATIONSHIPS.filter((r) => r.kind === 'reference').length },
              { label: 'Order statuses', value: ORDER_STATUSES.length },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-stone-200 bg-white p-4">
                <div className="text-2xl font-semibold">{s.value}</div>
                <div className="text-xs text-stone-500">{s.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ER diagram */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">Entity–relationship diagram</h2>
              <p className="mt-1 text-sm text-stone-500">
                Hover a field name to see what it stores. Lines show how collections connect.
              </p>
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-stone-600">
              <li className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-amber-600" /> PK — primary key
              </li>
              <li className="flex items-center gap-1.5">
                <Link2 className="h-3.5 w-3.5 text-sky-700" /> FK — link to another collection
              </li>
              <li>
                <span className="rounded bg-indigo-100 px-1 font-bold text-indigo-800">UQ</span> unique
              </li>
              <li>
                <span className="font-mono text-stone-400">field?</span> optional
              </li>
              <li className="flex items-center gap-1.5">
                <svg width="28" height="8" aria-hidden>
                  <line x1="0" y1="4" x2="28" y2="4" stroke="#047857" strokeWidth="2" />
                </svg>
                reference (1 → many)
              </li>
              <li className="flex items-center gap-1.5">
                <svg width="28" height="8" aria-hidden>
                  <line x1="0" y1="4" x2="28" y2="4" stroke="#b45309" strokeWidth="2" strokeDasharray="5 4" />
                </svg>
                value copied (snapshot)
              </li>
            </ul>
          </div>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-stone-200 bg-[radial-gradient(#e7e5e4_1px,transparent_1px)] bg-[length:18px_18px] bg-white p-6">
            <div className="mx-auto w-max">
              <SchemaDiagram collections={collections} />
            </div>
          </div>
          <p className="mt-2 text-xs text-stone-400 lg:hidden">Scroll sideways to see the full diagram.</p>
        </section>

        {/* Relationships */}
        <section>
          <h2 className="text-xl font-semibold">How the collections relate</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {RELATIONSHIPS.map((r) => {
              const from = COLLECTION_COLORS[r.from].solid;
              const to = COLLECTION_COLORS[r.to].solid;
              return (
                <div key={`${r.from}-${r.to}`} className="rounded-xl border border-stone-200 bg-white p-5">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                    <span className="rounded-md px-2 py-1 text-white" style={{ background: from }}>
                      {r.from}
                    </span>
                    <span className="flex items-center gap-1 text-stone-500">
                      {r.kind === 'snapshot' ? <Copy className="h-3.5 w-3.5" /> : null}
                      {r.cardinality}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                    <span className="rounded-md px-2 py-1 text-white" style={{ background: to }}>
                      {r.kind === 'snapshot' ? 'orders · order_items · old_gold' : r.to}
                    </span>
                  </div>
                  <h3 className="mt-3 font-semibold">{r.title}</h3>
                  <p className="mt-1 text-sm text-stone-600">{r.description}</p>
                  {r.kind === 'reference' && (
                    <p className="mt-2 font-mono text-xs text-stone-400">
                      {r.to}.{r.toField} → {r.from}.{r.fromField}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Key concepts */}
        <section>
          <h2 className="text-xl font-semibold">Key design decisions</h2>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-stone-200 bg-white p-5">
              <Copy className="h-5 w-5 text-amber-700" />
              <h3 className="mt-2 font-semibold">Price history never changes</h3>
              <p className="mt-1 text-sm text-stone-600">
                The gold rate is updated every morning in <em>Constants</em>. When an order is created the rate
                and making charges are copied into it, so old bills always show the price that was agreed.
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-5">
              <Scale className="h-5 w-5 text-amber-700" />
              <h3 className="mt-2 font-semibold">Weights in tola, exact money</h3>
              <p className="mt-1 text-sm text-stone-600">
                Gold weight is stored in tola (1 tola = {SHOP_CONFIG.tolaToGrams} g) to 4 decimal places; amounts
                are stored to 2 decimal places. All totals are calculated on the server, never typed by hand.
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-5">
              <Layers className="h-5 w-5 text-amber-700" />
              <h3 className="mt-2 font-semibold">All-or-nothing saves</h3>
              <p className="mt-1 text-sm text-stone-600">
                Creating an order writes the customer, order, items and old gold together in one transaction —
                either everything is saved or nothing is, so data can never be half-written.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-stone-200 bg-white p-5">
            <h3 className="font-semibold">
              Order lifecycle <span className="font-mono text-sm font-normal text-stone-400">orders.status</span>
            </h3>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {ORDER_STATUSES.filter((s) => s !== 'cancelled').map((s, i, arr) => (
                <span key={s} className="flex items-center gap-2">
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-medium ${ORDER_STATUS_META[s].badgeClass}`}
                    title={ORDER_STATUS_META[s].description}
                  >
                    {ORDER_STATUS_META[s].label}
                  </span>
                  {i < arr.length - 1 && <ArrowRight className="h-4 w-4 text-stone-400" />}
                </span>
              ))}
            </div>
            <p className="mt-3 text-sm text-stone-600">
              An order can also be{' '}
              <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${ORDER_STATUS_META.cancelled.badgeClass}`}>
                {ORDER_STATUS_META.cancelled.label}
              </span>{' '}
              at any stage. Requests placed by customers online start as “{ORDER_STATUS_META.quote_requested.label}”
              until the shop sets the price.
            </p>
          </div>
        </section>

        {/* Field reference */}
        <section>
          <h2 className="text-xl font-semibold">Field reference</h2>
          <p className="mt-1 text-sm text-stone-500">Every field in every collection, with its data type and rules.</p>
          <div className="mt-4 space-y-6">
            {collections.map((c) => {
              const color = COLLECTION_COLORS[c.key];
              return (
                <div key={c.key} className="overflow-hidden rounded-xl border bg-white" style={{ borderColor: color.border }}>
                  <div className="px-5 py-3" style={{ background: color.tint }}>
                    <div className="flex flex-wrap items-baseline gap-x-3">
                      <h3 className="font-semibold" style={{ color: color.solid }}>
                        {c.label}
                      </h3>
                      <span className="font-mono text-xs text-stone-500">db.{c.key}</span>
                    </div>
                    <p className="text-sm text-stone-600">{c.description}</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <thead className="border-b border-stone-100 text-xs uppercase tracking-wide text-stone-400">
                        <tr>
                          <th className="px-5 py-2 font-medium">Field</th>
                          <th className="px-3 py-2 font-medium">Type</th>
                          <th className="px-3 py-2 font-medium">Rules</th>
                          <th className="px-5 py-2 font-medium">Meaning</th>
                        </tr>
                      </thead>
                      <tbody>
                        {c.fields.map((f) => (
                          <tr key={f.name} className="border-b border-stone-50 align-top last:border-0">
                            <td className="whitespace-nowrap px-5 py-2 font-mono text-[13px] text-stone-800">{f.name}</td>
                            <td className="px-3 py-2">
                              <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs text-stone-600">
                                {f.type}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-xs text-stone-500">
                              <div className="flex flex-wrap gap-1">
                                {constraintText(f).map((t) => (
                                  <span key={t} className="rounded border border-stone-200 px-1.5 py-0.5">
                                    {t}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-5 py-2 text-stone-600">
                              {f.description}
                              {f.enumValues.length > 0 && (
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {f.enumValues.map((v) => (
                                    <span key={v} className="rounded bg-purple-50 px-1.5 py-0.5 font-mono text-[11px] text-purple-700">
                                      {v}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {c.indexes.length > 0 && (
                    <div className="border-t border-stone-100 px-5 py-2 text-xs text-stone-500">
                      <span className="font-medium text-stone-600">Indexes (fast lookups): </span>
                      {c.indexes.map((i) => (
                        <span key={i} className="mr-2 font-mono">[{i}]</span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
