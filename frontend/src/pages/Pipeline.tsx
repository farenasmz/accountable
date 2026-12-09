import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDeals, useMoveDeal } from "../api/hooks";
import type { Deal, StageKey } from "../api/types";
import { LateBadge } from "../components/Badges";
import { DealForm } from "../components/forms";
import { PlusIcon, SearchIcon } from "../components/Icons";
import { matchesQuery } from "../lib/tableUtils";
import { useToast } from "../components/Toast";
import { formatDate, formatMoney, formatPercent, todayISO } from "../lib/format";
import { isLate } from "../lib/late";
import { boardTotals, columnTotals } from "../lib/pipelineTotals";
import { isOpenStage, STAGES } from "../lib/stages";

type Columns = Record<StageKey, number[]>;
const KEYS = STAGES.map((s) => s.key);

function columnsOf(deals: Deal[]): Columns {
  const out = Object.fromEntries(KEYS.map((k) => [k, [] as number[]])) as Columns;
  [...deals].sort((a, b) => a.position - b.position || a.id - b.id).forEach((d) => out[d.stage].push(d.id));
  return out;
}

function CardBody({ deal, today }: { deal: Deal; today: string }) {
  return (
    <>
      <div className="n">
        <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
      </div>
      <div className="o">{deal.organization_name ?? "No organization"}</div>
      <div className="m">
        <span>{formatMoney(deal.value)}</span>
        <span>{formatPercent(deal.probability)}</span>
      </div>
      <div className="m2">
        <span>{formatDate(deal.close_date) || "No close date"}</span>
        {isLate(deal, today) && <LateBadge />}
      </div>
    </>
  );
}

function SortableCard({ deal, today, frozen }: { deal: Deal; today: string; frozen: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    disabled: frozen,
  });
  return (
    <div
      ref={setNodeRef}
      className={`card${isDragging ? " dragging" : ""}`}
      data-testid="deal-card"
      data-deal-id={deal.id}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      aria-label={`${deal.name}, ${deal.organization_name ?? "no organization"}, ${formatMoney(deal.value)}`}
      {...attributes}
      {...listeners}
    >
      <CardBody deal={deal} today={today} />
    </div>
  );
}

function Column({
  stage,
  ids,
  deals,
  byId,
  today,
  onAdd,
  visible,
}: {
  stage: StageKey;
  ids: number[];
  deals: Deal[];
  byId: Map<number, Deal>;
  today: string;
  onAdd: () => void;
  visible: Set<number> | null;
}) {
  const info = STAGES.find((s) => s.key === stage)!;
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const t = columnTotals(deals, stage);
  return (
    <section
      className={`col${isOver ? " over" : ""}`}
      data-testid={`column-${stage}`}
      aria-label={`${info.label} column`}
    >
      <div className="ch">
        <div className="bar" style={{ background: info.color }} />
        <div className="nm">
          {info.label}
          <span className="cnt" data-testid="column-count">
            {t.count}
          </span>
        </div>
        <div className="fig">
          <span>Value</span>
          <b data-testid="column-value">{formatMoney(t.value)}</b>
        </div>
        {isOpenStage(stage) && (
          <div className="fig">
            <span>Expected</span>
            <b data-testid="column-expected">{formatMoney(t.expected)}</b>
          </div>
        )}
      </div>
      <div ref={setNodeRef} style={{ minHeight: 40 }}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {ids
            .filter((id) => !visible || visible.has(id))
            .map(
              (id) => byId.get(id) && <SortableCard key={id} deal={byId.get(id)!} today={today} frozen={!!visible} />,
            )}
        </SortableContext>
      </div>
      <button className="add-in-col" onClick={onAdd} aria-label={`Add deal in ${info.label}`}>
        <PlusIcon size={14} /> Add deal
      </button>
    </section>
  );
}

export function Pipeline() {
  const q = useDeals();
  const moveDeal = useMoveDeal();
  const toast = useToast();
  const [adding, setAdding] = useState<StageKey | null>(null);
  const [local, setLocal] = useState<Columns | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const today = todayISO();

  const deals = useMemo(() => q.data ?? [], [q.data]);
  const byId = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);
  const columns = local ?? columnsOf(deals);
  // While a search is active only matching cards show, and cards can't be moved (their places among the hidden ones would be unclear)
  const visible = useMemo(
    () =>
      query.trim()
        ? new Set(
            deals.filter((d) => matchesQuery([d.name, d.organization_name, d.contact_name], query)).map((d) => d.id),
          )
        : null,
    [deals, query],
  );
  const totals = boardTotals(deals);
  const late = deals.filter((d) => isLate(d, today)).length;

  // The keyboard handler below outlives a render, so it reads the latest board through refs.
  const localRef = useRef<Columns | null>(null);
  const dealsRef = useRef(deals);
  useLayoutEffect(() => {
    localRef.current = local;
    dealsRef.current = deals;
  });

  // Left and right jump to the top of the neighbouring column; up and down move within a column.
  const coordinateGetter: KeyboardCoordinateGetter = (event, args) => {
    if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
      event.preventDefault();
      const cols = localRef.current ?? columnsOf(dealsRef.current);
      const here = KEYS.find((k) => cols[k].includes(args.context.active?.id as number));
      const next = here && KEYS[KEYS.indexOf(here) + (event.code === "ArrowRight" ? 1 : -1)];
      const rect = next ? args.context.droppableRects.get(next) : undefined;
      return rect ? { x: rect.left + 8, y: rect.top + 8 } : undefined;
    }
    return sortableKeyboardCoordinates(event, args);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter }),
  );

  const containerOf = (id: UniqueIdentifier, cols: Columns): StageKey | undefined =>
    KEYS.includes(id as StageKey) ? (id as StageKey) : KEYS.find((k) => cols[k].includes(id as number));

  const onDragStart = (e: DragStartEvent) => {
    setActiveId(e.active.id as number);
    setLocal(columnsOf(deals));
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !local) return;
    const from = containerOf(active.id, local);
    const to = containerOf(over.id, local);
    if (!from || !to || from === to) return;
    setLocal((prev) => {
      if (!prev) return prev;
      const target = [...prev[to]];
      let index = target.length;
      if (!KEYS.includes(over.id as StageKey)) {
        const overIndex = target.indexOf(over.id as number);
        const below =
          active.rect.current.translated && active.rect.current.translated.top > over.rect.top + over.rect.height;
        index = overIndex + (below ? 1 : 0);
      }
      target.splice(index, 0, active.id as number);
      return { ...prev, [from]: prev[from].filter((i) => i !== active.id), [to]: target };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const cols = local;
    setActiveId(null);
    setLocal(null);
    if (!cols || !over) return;
    const from = containerOf(active.id, cols);
    const to = containerOf(over.id, cols);
    if (!from || !to) return;
    let items = cols[to];
    if (from === to) {
      const oldIndex = items.indexOf(active.id as number);
      const newIndex = KEYS.includes(over.id as StageKey) ? items.length - 1 : items.indexOf(over.id as number);
      if (oldIndex !== newIndex) items = arrayMove(items, oldIndex, newIndex);
    }
    const position = items.indexOf(active.id as number);
    const deal = byId.get(active.id as number);
    if (!deal || position < 0) return;
    if (deal.stage === to && deal.position === position) return;
    moveDeal({ id: deal.id, stage: to, position }, () => toast("Couldn't move the deal. It was put back.", "error"));
  };

  const active = activeId ? byId.get(activeId) : undefined;

  return (
    <>
      <div className="page-top">
        <h1>Pipeline</h1>
        <span className="spacer" />
        <div className="search">
          <SearchIcon />
          <input
            type="search"
            aria-label="Search deals"
            placeholder="Search deals"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button className="btn" onClick={() => setAdding("new")}>
          <PlusIcon /> Add deal
        </button>
      </div>
      {q.isError && (
        <div className="alert" role="alert">
          Couldn't load the pipeline.
        </div>
      )}
      <div className="board-top" aria-label="Open pipeline totals">
        <div>
          <div className="l">Open deals</div>
          <div className="n" data-testid="board-count">
            {totals.count}
          </div>
        </div>
        <div>
          <div className="l">Open value</div>
          <div className="n" data-testid="board-value">
            {formatMoney(totals.value)}
          </div>
        </div>
        <div>
          <div className="l">Expected revenue</div>
          <div className="n" data-testid="board-expected">
            {formatMoney(totals.expected)}
          </div>
        </div>
        <div>
          <div className="l">Late deals</div>
          <div className="n" style={late ? { color: "var(--raspberry-ink)" } : undefined} data-testid="board-late">
            {late}
          </div>
        </div>
      </div>
      {visible && (
        <p className="search-note" role="status" data-testid="search-note">
          Showing {visible.size} of {deals.length} deals. Clear the search to move cards.
        </p>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActiveId(null);
          setLocal(null);
        }}
      >
        <div className="board">
          {STAGES.map((s) => (
            <Column
              key={s.key}
              stage={s.key}
              ids={columns[s.key]}
              deals={deals}
              byId={byId}
              today={today}
              onAdd={() => setAdding(s.key)}
              visible={visible}
            />
          ))}
        </div>
        <DragOverlay>
          {active ? (
            <div className="card overlay-card">
              <CardBody deal={active} today={today} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      {adding && <DealForm presetStage={adding} onClose={() => setAdding(null)} />}
    </>
  );
}
