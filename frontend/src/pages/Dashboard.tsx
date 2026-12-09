import { format, parseISO } from "date-fns";
import { Link } from "react-router-dom";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useDashboard, useMarkDone } from "../api/hooks";
import type { Activity } from "../api/types";
import { ActivityIcon } from "../components/Icons";
import { formatDate, formatMoney, formatMoneyShort } from "../lib/format";
import { stageInfo } from "../lib/stages";

const AXIS = { fontFamily: "Instrument Sans, sans-serif", fontSize: 10.5, fill: "var(--muted)" };
// Recharts draws its tooltip box with its own light colors unless told otherwise
const TOOLTIP = { backgroundColor: "var(--tooltip-bg)", border: "1px solid var(--tooltip-line)" };
const LABEL = { fontFamily: "Instrument Sans, sans-serif", fontSize: 10.5, fill: "var(--muted)" };

function greeting(hour: number) {
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

const subjectPath = (a: Activity) =>
  a.subject_kind === "deal" ? `/deals/${a.subject_id}` : `/contacts/${a.subject_id}`;

function FollowUp({ a, overdue }: { a: Activity; overdue?: boolean }) {
  const done = useMarkDone();
  return (
    <div className={`fu${overdue ? " overdue" : ""}`} data-testid="follow-up">
      <input
        type="checkbox"
        className="cb"
        checked={a.done}
        aria-label={`Mark done: ${a.description}`}
        onChange={(e) => done.mutate({ id: a.id, done: e.target.checked })}
      />
      <div>
        <div className="t">{a.description}</div>
        <div className="s">
          <Link to={subjectPath(a)}>{a.subject_name}</Link>
          {a.organization_name && <> · {a.organization_name}</>}
        </div>
      </div>
      <div className="when">{formatDate(a.follow_up_date)}</div>
    </div>
  );
}

export function Dashboard() {
  const { data: d, isError, isLoading } = useDashboard();
  if (isError)
    return (
      <div className="alert" role="alert">
        Couldn't load the dashboard.
      </div>
    );
  if (isLoading || !d)
    return (
      <div aria-busy="true">
        <div className="hello">&nbsp;</div>
        <div className="kpis">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="panel" style={{ height: 110 }} />
          ))}
        </div>
      </div>
    );

  const today = parseISO(d.today);
  const monthLabel = format(today, "MMMM yyyy");
  const maxFunnel = Math.max(...d.funnel.map((f) => f.value), 1);
  const chartData = d.months.map((m) => ({ ...m, full: format(parseISO(`${m.month}-01`), "MMM yyyy") }));

  return (
    <>
      <h1 className="hello">{greeting(new Date().getHours())}</h1>
      <div className="sub">{format(today, "EEEE, MMM d, yyyy")}</div>

      <div className="kpis">
        <div className="panel kpi">
          <div className="lab">Open pipeline</div>
          <div className="num" data-testid="kpi-open-value">
            {formatMoney(d.open_value)}
          </div>
          <div className="note">
            {d.open_deals} open deals{d.late_deals ? ` · ${d.late_deals} late` : ""}
          </div>
        </div>
        <div className="panel kpi">
          <div className="lab">Expected revenue</div>
          <div className="num" data-testid="kpi-expected">
            {formatMoney(d.expected_revenue)}
          </div>
          <div className="note">Value times probability</div>
        </div>
        <div className="panel kpi">
          <div className="lab">Revenue won this month</div>
          <div className="num" data-testid="kpi-won-revenue">
            {formatMoney(d.won_this_month)}
          </div>
          <div className="note">{monthLabel}</div>
        </div>
        <div className="panel kpi">
          <div className="lab">Deals won this month</div>
          <div className="num" data-testid="kpi-won-count">
            {d.deals_won_this_month}
          </div>
          <div className="note">{monthLabel}</div>
        </div>
      </div>

      <div className="grid2">
        <section className="panel" aria-label="Revenue won">
          <h2>Revenue won</h2>
          <div className="hint">Per month, last 12 months</div>
          <div role="img" aria-label="Line chart of revenue won per month over the last 12 months">
            <ResponsiveContainer width="100%" height={230}>
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="var(--chart-line)" stopOpacity={0.36} />
                    <stop offset="1" stopColor="var(--chart-line)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={LABEL} />
                <YAxis tickLine={false} axisLine={false} tick={AXIS} width={52} tickFormatter={formatMoneyShort} />
                <Tooltip
                  contentStyle={TOOLTIP}
                  formatter={(v: number) => [formatMoney(v), "Revenue won"]}
                  labelFormatter={(_, p) => p?.[0]?.payload?.full ?? ""}
                />
                <Area
                  type="linear"
                  dataKey="revenue"
                  stroke="var(--chart-line)"
                  strokeWidth={2}
                  fill="url(#rev)"
                  isAnimationActive={false}
                  dot={(p: { index?: number; cx?: number; cy?: number }) =>
                    p.index === chartData.length - 1 ? (
                      <circle key="last" cx={p.cx} cy={p.cy} r={4} fill="var(--chart-line)" />
                    ) : (
                      <g key={p.index} />
                    )
                  }
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="panel" aria-label="Deals won">
          <h2>Deals won</h2>
          <div className="hint">Per month, last 12 months</div>
          <div role="img" aria-label="Bar chart of deals won per month over the last 12 months">
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={LABEL} />
                <YAxis tickLine={false} axisLine={false} tick={AXIS} width={30} allowDecimals={false} />
                <Tooltip
                  contentStyle={TOOLTIP}
                  cursor={{ fill: "var(--chart-cursor)" }}
                  formatter={(v: number) => [v, "Deals won"]}
                  labelFormatter={(_, p) => p?.[0]?.payload?.full ?? ""}
                />
                <Bar
                  dataKey="deals_won"
                  fill="var(--chart-bar)"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="panel" aria-label="Pipeline funnel" style={{ marginBottom: 16 }}>
        <h2>Pipeline funnel</h2>
        <div className="hint">Total value that has reached each stage, with won deals at the end</div>
        <div className="funnel">
          {d.funnel.map((f) => (
            <div className="r" key={f.stage} data-testid={`funnel-${f.stage}`}>
              <span>
                {f.label} <span className="c">{f.count}</span>
              </span>
              <div>
                <div
                  className="bar"
                  style={{ width: `${(f.value / maxFunnel) * 100}%`, background: stageInfo(f.stage).color }}
                />
              </div>
              <span className="v">{formatMoney(f.value)}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid2">
        <section className="panel" aria-label="Follow-ups">
          <h2>Follow-ups</h2>
          <div className="hint">Overdue, and due in the next 7 days</div>
          {d.overdue.length === 0 && d.upcoming.length === 0 && (
            <p className="muted">Nothing to follow up. Add a follow-up date when you log an activity.</p>
          )}
          {d.overdue.length > 0 && <div className="grp overdue">Overdue</div>}
          {d.overdue.map((a) => (
            <FollowUp key={a.id} a={a} overdue />
          ))}
          {d.upcoming.length > 0 && <div className="grp">Next 7 days</div>}
          {d.upcoming.map((a) => (
            <FollowUp key={a.id} a={a} />
          ))}
        </section>
        <section className="panel" aria-label="Recent activity">
          <h2>Recent activity</h2>
          <div className="hint">Latest 10 entries</div>
          {d.recent_activity.length === 0 && <p className="muted">No activity yet.</p>}
          {d.recent_activity.map((a) => (
            <div className="act" key={a.id} data-testid="recent-activity">
              <div className={`ic ${a.type}`}>
                <ActivityIcon type={a.type} />
              </div>
              <div className="body">
                <div className="tx">{a.description}</div>
                <div className="sm">
                  <Link to={subjectPath(a)}>{a.subject_name}</Link>
                  {a.organization_name && <> · {a.organization_name}</>}
                </div>
              </div>
              <div className="dt">{formatDate(a.occurred_at)}</div>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
