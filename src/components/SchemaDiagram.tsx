import { KeyRound, Link2 } from 'lucide-react';
import type { CSSProperties } from 'react';
import type {
  CollectionKey,
  SchemaCollection,
  SchemaField,
} from '@/lib/schema-diagram';

export const COLLECTION_COLORS: Record<CollectionKey, { solid: string; tint: string; border: string }> = {
  customers: { solid: '#0369a1', tint: '#f0f9ff', border: '#bae6fd' },
  makers: { solid: '#0f766e', tint: '#f0fdfa', border: '#99f6e4' },
  catalog_items: { solid: '#a16207', tint: '#fefce8', border: '#fef08a' },
  constants: { solid: '#b45309', tint: '#fffbeb', border: '#fde68a' },
  orders: { solid: '#047857', tint: '#ecfdf5', border: '#a7f3d0' },
  order_items: { solid: '#6d28d9', tint: '#f5f3ff', border: '#ddd6fe' },
  old_gold: { solid: '#be123c', tint: '#fff1f2', border: '#fecdd3' },
};

const CARD_W = 300;
const HEADER_H = 64;
const ROW_H = 30;
const CARD_PAD = 8;
const COL_X = [0, 410, 820];
const V_GAP = 60;

type Box = { x: number; y: number; h: number };

function cardHeight(c: SchemaCollection) {
  return HEADER_H + c.fields.length * ROW_H + CARD_PAD;
}

function computeLayout(collections: SchemaCollection[]) {
  const byKey = Object.fromEntries(collections.map((c) => [c.key, c])) as Record<
    CollectionKey,
    SchemaCollection
  >;
  const h = (k: CollectionKey) => cardHeight(byKey[k]);

  const boxes: Record<CollectionKey, Box> = {
    customers: { x: COL_X[0], y: 0, h: h('customers') },
    makers: { x: COL_X[0], y: h('customers') + V_GAP, h: h('makers') },
    orders: { x: COL_X[1], y: 0, h: h('orders') },
    order_items: { x: COL_X[2], y: 0, h: h('order_items') },
    constants: {
      x: COL_X[0],
      y: Math.max(h('orders') - h('constants'), h('customers') + h('makers') + V_GAP * 2),
      h: h('constants'),
    },
    old_gold: { x: COL_X[2], y: h('order_items') + V_GAP, h: h('old_gold') },
    catalog_items: {
      x: COL_X[2],
      y: h('order_items') + h('old_gold') + V_GAP * 2,
      h: h('catalog_items'),
    },
  };

  const rowY = (key: CollectionKey, field: string) => {
    const idx = byKey[key].fields.findIndex((f) => f.name === field);
    return boxes[key].y + HEADER_H + Math.max(idx, 0) * ROW_H + ROW_H / 2;
  };

  const bottom = Math.max(...Object.values(boxes).map((b) => b.y + b.h));
  return { boxes, rowY, width: COL_X[2] + CARD_W, height: bottom + 4 };
}

function Badge({ children, style, title }: { children: React.ReactNode; style?: CSSProperties; title?: string }) {
  return (
    <span
      title={title}
      style={style}
      className="rounded px-1 py-px text-[9px] font-bold uppercase leading-none tracking-wide"
    >
      {children}
    </span>
  );
}

function FieldRow({ field }: { field: SchemaField }) {
  const ref = field.refCollection ? COLLECTION_COLORS[field.refCollection] : null;
  return (
    <div
      className="flex items-center gap-1.5 border-t border-stone-100 px-3 text-[12px]"
      style={{ height: ROW_H, background: ref ? ref.tint : undefined }}
    >
      <span className="flex w-3.5 shrink-0 justify-center">
        {field.isPrimaryKey ? (
          <KeyRound className="h-3.5 w-3.5 text-amber-600" />
        ) : ref ? (
          <Link2 className="h-3.5 w-3.5" style={{ color: ref.solid }} />
        ) : null}
      </span>
      <span
        className={`truncate font-mono ${field.auto ? 'text-stone-400' : 'text-stone-800'} ${
          field.isPrimaryKey || ref ? 'font-semibold' : ''
        }`}
        title={field.description}
      >
        {field.name}
        {!field.required && <span className="text-stone-400">?</span>}
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-1">
        {field.isPrimaryKey && <Badge style={{ background: '#fef3c7', color: '#92400e' }}>PK</Badge>}
        {ref && (
          <Badge style={{ background: ref.solid, color: '#fff' }} title={`References ${field.refCollection}`}>
            FK
          </Badge>
        )}
        {field.unique && !field.isPrimaryKey && (
          <Badge style={{ background: '#e0e7ff', color: '#3730a3' }}>UQ</Badge>
        )}
        {field.enumValues.length > 0 && (
          <Badge style={{ background: '#f3e8ff', color: '#6b21a8' }} title={field.enumValues.join(' | ')}>
            enum
          </Badge>
        )}
        {field.snapshotFromConstants && (
          <Badge style={{ background: '#fef3c7', color: '#b45309' }} title="Copied from Constants at order time">
            copy
          </Badge>
        )}
        <span className="w-14 text-right font-mono text-[11px] text-stone-500">{field.type}</span>
      </span>
    </div>
  );
}

export function CollectionCard({
  collection,
  style,
  className = '',
}: {
  collection: SchemaCollection;
  style?: CSSProperties;
  className?: string;
}) {
  const color = COLLECTION_COLORS[collection.key];
  return (
    <div
      className={`overflow-hidden rounded-xl border bg-white shadow-sm ${className}`}
      style={{ borderColor: color.border, ...style }}
    >
      <div
        className="flex flex-col justify-center px-3"
        style={{ height: HEADER_H, background: color.solid, color: '#fff' }}
      >
        <div className="flex items-center justify-between">
          <span className="text-[15px] font-semibold">{collection.label}</span>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-medium">
            {collection.fields.length} fields
          </span>
        </div>
        <span className="font-mono text-[11px] opacity-80">
          db.{collection.key} · model {collection.modelName}
        </span>
      </div>
      {collection.fields.map((f) => (
        <FieldRow key={f.name} field={f} />
      ))}
    </div>
  );
}

function Label({ x, y, text, color }: { x: number; y: number; text: string; color: string }) {
  return (
    <text x={x} y={y} fill={color} fontSize={11} fontWeight={700} textAnchor="middle">
      {text}
    </text>
  );
}

/** Crow's-foot "many" marker entering a card's left edge at (x, y). */
function ManyEnd({ x, y, color, optional }: { x: number; y: number; color: string; optional?: boolean }) {
  return (
    <g stroke={color} strokeWidth={1.75} fill="none">
      <path d={`M ${x - 12} ${y} L ${x} ${y - 7} M ${x - 12} ${y} L ${x} ${y + 7}`} />
      {optional ? (
        <circle cx={x - 18} cy={y} r={4} fill="#fff" />
      ) : (
        <path d={`M ${x - 17} ${y - 7} L ${x - 17} ${y + 7}`} />
      )}
    </g>
  );
}

/** "Exactly one" marker leaving a card's right edge at (x, y). */
function OneEnd({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <path
      d={`M ${x + 8} ${y - 7} L ${x + 8} ${y + 7} M ${x + 13} ${y - 7} L ${x + 13} ${y + 7}`}
      stroke={color}
      strokeWidth={1.75}
    />
  );
}

export function SchemaDiagram({ collections }: { collections: SchemaCollection[] }) {
  const { boxes, rowY, width, height } = computeLayout(collections);
  const byKey = Object.fromEntries(collections.map((c) => [c.key, c])) as Record<
    CollectionKey,
    SchemaCollection
  >;

  const right = (k: CollectionKey) => boxes[k].x + CARD_W;
  const left = (k: CollectionKey) => boxes[k].x;

  // Customers._id → Orders.customer_id
  const c1 = { x1: right('customers'), y1: rowY('customers', '_id'), x2: left('orders'), y2: rowY('orders', 'customer_id') };
  const custElbow = c1.x1 + 40;

  // Makers._id → Orders.maker_id
  const m1 = { x1: right('makers'), y1: rowY('makers', '_id'), x2: left('orders'), y2: rowY('orders', 'maker_id') };
  const makerElbow = m1.x1 + 25;

  // Orders._id → OrderItems.order_id / OldGold.order_id
  const oY = rowY('orders', '_id');
  const oX = right('orders');
  const orderElbow = oX + 40;
  const itemY = rowY('order_items', 'order_id');
  const oldY = rowY('old_gold', 'order_id');

  // Constants → snapshot fields (dashed)
  const kY = rowY('constants', 'gold_rate_per_tola');
  const kX = right('constants');
  const snapElbow = kX + 70;
  const routeY = Math.max(boxes.orders.y + boxes.orders.h, boxes.constants.y + boxes.constants.h) + 30;
  const snapTrunkX = right('orders') + 75;
  const snapOrderY = rowY('orders', 'gold_rate_per_tola');
  const snapItemY = rowY('order_items', 'gold_rate_per_tola');
  const snapOldY = rowY('old_gold', 'gold_rate_per_tola');
  const totalH = Math.max(height, routeY + 20);

  const custColor = COLLECTION_COLORS.customers.solid;
  const makerColor = COLLECTION_COLORS.makers.solid;
  const orderColor = COLLECTION_COLORS.orders.solid;
  const constColor = COLLECTION_COLORS.constants.solid;

  return (
    <div className="relative" style={{ width, height: totalH }}>
      <svg
        className="absolute inset-0"
        width={width}
        height={totalH}
        viewBox={`0 0 ${width} ${totalH}`}
        aria-hidden
      >
        <defs>
          <marker id="snap-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={constColor} />
          </marker>
        </defs>

        {/* Snapshot (dashed) lines — drawn first so solid references sit on top */}
        <g stroke={constColor} strokeWidth={1.75} strokeDasharray="6 5" fill="none" opacity={0.85}>
          <path
            d={`M ${kX} ${kY} H ${snapElbow} V ${snapOrderY} H ${left('orders') - 2}`}
            markerEnd="url(#snap-arrow)"
          />
          <path d={`M ${snapElbow} ${kY} V ${routeY} H ${snapTrunkX} V ${snapItemY} H ${left('order_items') - 2}`} markerEnd="url(#snap-arrow)" />
          <path d={`M ${snapTrunkX} ${routeY} V ${snapOldY} H ${left('old_gold') - 2}`} markerEnd="url(#snap-arrow)" />
        </g>
        <g fontSize={11} fontWeight={600} fill={constColor}>
          <rect x={snapElbow + 10} y={routeY - 22} width={196} height={18} rx={9} fill="#fffbeb" stroke="#fde68a" />
          <text x={snapElbow + 108} y={routeY - 9} textAnchor="middle">
            rates copied at order time
          </text>
        </g>

        {/* Customers 1 ── N Orders */}
        <path
          d={`M ${c1.x1} ${c1.y1} H ${custElbow} V ${c1.y2} H ${c1.x2}`}
          stroke={custColor}
          strokeWidth={2}
          fill="none"
        />
        <OneEnd x={c1.x1} y={c1.y1} color={custColor} />
        <ManyEnd x={c1.x2} y={c1.y2} color={custColor} />
        <Label x={c1.x1 + 26} y={c1.y1 - 10} text="1" color={custColor} />
        <Label x={c1.x2 - 26} y={c1.y2 - 10} text="N" color={custColor} />

        {/* Makers 1 ── 0..N Orders */}
        <path
          d={`M ${m1.x1} ${m1.y1} H ${makerElbow} V ${m1.y2} H ${m1.x2}`}
          stroke={makerColor}
          strokeWidth={2}
          fill="none"
        />
        <OneEnd x={m1.x1} y={m1.y1} color={makerColor} />
        <ManyEnd x={m1.x2} y={m1.y2} color={makerColor} optional />
        <Label x={m1.x1 + 22} y={m1.y1 - 10} text="1" color={makerColor} />
        <Label x={m1.x2 - 52} y={m1.y2 - 10} text="0..N" color={makerColor} />

        {/* Orders 1 ── N Order Items, 1 ── 0..N Old Gold */}
        <path
          d={`M ${oX} ${oY} H ${orderElbow} V ${itemY} H ${left('order_items')} M ${orderElbow} ${itemY} V ${oldY} H ${left('old_gold')}`}
          stroke={orderColor}
          strokeWidth={2}
          fill="none"
        />
        <OneEnd x={oX} y={oY} color={orderColor} />
        <ManyEnd x={left('order_items')} y={itemY} color={orderColor} />
        <ManyEnd x={left('old_gold')} y={oldY} color={orderColor} optional />
        <Label x={oX + 26} y={oY - 10} text="1" color={orderColor} />
        <Label x={left('order_items') - 30} y={itemY - 10} text="N" color={orderColor} />
        <Label x={left('old_gold') - 52} y={oldY - 10} text="0..N" color={orderColor} />
      </svg>

      {(Object.keys(boxes) as CollectionKey[]).map((key) => (
        <CollectionCard
          key={key}
          collection={byKey[key]}
          className="absolute"
          style={{ left: boxes[key].x, top: boxes[key].y, width: CARD_W }}
        />
      ))}
    </div>
  );
}
