import Link from "next/link";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { relationOptions, workspaceRpc } from "@/lib/workspace/queries";
import { WorkspaceShell } from "@/components/workspace/shell";
import type { Search } from "@/components/workspace/collection";
import { RecordForm } from "@/components/workspace/record-form";
import { ActionForm } from "@/components/action-form";
import { setDateBlock } from "@/app/trust-actions";
import { rpc } from "@/lib/marketplace/data";
import s from "./calendar.module.css";

type Item = { id: string; date: string; time: string; title: string; subtitle: string; type: string; link: string };
type Day = { date: string; occupied: number; availability: string; reason: string | null; note: string | null };
const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const reasons: [string, string][] = [["external_event", "Evento externo"], ["personal", "Compromisso pessoal"], ["vacation", "Férias"], ["maintenance", "Manutenção"], ["other", "Outro"]];
const cap = (t: string) => t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const shift = (month: string, n: number) => { const d = new Date(`${month}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return iso(d).slice(0, 7); };

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const workspace = await requireActiveWorkspace(), search = await searchParams;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(search.mes || "")) ? String(search.mes) : today.slice(0, 7);
  const first = new Date(`${month}-01T12:00:00Z`), last = new Date(first); last.setUTCMonth(last.getUTCMonth() + 1); last.setUTCDate(0);
  const from = iso(first), until = iso(last);
  const selected = /^\d{4}-\d{2}-\d{2}$/.test(String(search.dia || "")) && String(search.dia).startsWith(month) ? String(search.dia) : today.startsWith(month) ? today : from;

  const load = (p: number) => workspaceRpc<{ total: number; rows: Item[] }>(workspace, "decpro_calendar_page", { p_from: from, p_until: until, p_page: p });
  const firstPage = await load(1);
  // The RPC pages by 30; a busy month needs a few more pages to fill every day.
  const more = await Promise.all(Array.from({ length: Math.min(5, Math.ceil(firstPage.total / 30) - 1) }, (_, i) => load(i + 2)));
  const items = [firstPage, ...more].flatMap(page => page.rows);
  const { data: profile, error } = await workspace.supabase.from("provider_profiles").select("id").eq("organization_id", workspace.organization.id).maybeSingle();
  if (error) throw new Error("Não foi possível consultar a agenda do perfil público.");
  const days = profile ? (await rpc<{ rows: Day[] }>(workspace.supabase, "decpro_provider_schedule_page", { p_provider: profile.id, p_from: from, p_until: until })).rows : [];
  const dayInfo = new Map(days.map(d => [d.date, d]));
  const byDate = Map.groupBy(items, item => item.date);
  const options = await relationOptions(workspace, "appointments");

  const cells: (string | null)[] = [...Array(first.getUTCDay()).fill(null), ...Array.from({ length: last.getUTCDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  const monthName = cap(first.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }));
  const selectedItems = byDate.get(selected) || [], info = dayInfo.get(selected);
  const selectedLabel = cap(new Date(`${selected}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }));

  return <WorkspaceShell workspace={workspace} title="Agenda" description="Toque em um dia para ver seus eventos e compromissos, bloquear a data ou marcar um encontro.">
    <div className={s.layout}>
      <section className={s.calendar} aria-label={`Calendário de ${monthName}`}>
        <header className={s.monthNav}>
          <Link href={`?mes=${shift(month, -1)}`} aria-label="Mês anterior">‹</Link>
          <h2>{monthName}</h2>
          <Link href={`?mes=${shift(month, 1)}`} aria-label="Próximo mês">›</Link>
        </header>
        {!today.startsWith(month) && <Link className={s.today} href="?">Voltar para hoje</Link>}
        <div className={s.grid}>
          {weekdays.map(w => <span key={w} className={s.weekday} aria-hidden="true">{w}</span>)}
          {cells.map((date, i) => {
            if (!date) return <span key={`blank-${i}`} aria-hidden="true"/>;
            const count = byDate.get(date)?.length || 0, blocked = !!dayInfo.get(date)?.reason;
            const label = `${Number(date.slice(8))}${count ? `, ${count} ${count === 1 ? "item" : "itens"}` : ""}${blocked ? ", data bloqueada" : ""}`;
            return <Link key={date} href={`?mes=${month}&dia=${date}`} className={s.day} aria-label={label} aria-current={date === selected ? "date" : undefined} data-today={date === today || undefined} data-blocked={blocked || undefined}>
              <span>{Number(date.slice(8))}</span>{count > 0 && <small>{count}</small>}
            </Link>;
          })}
        </div>
        <p className={s.legend}><span data-kind="items"/>Com eventos ou compromissos <span data-kind="blocked"/>Data bloqueada</p>
      </section>

      <section className={s.detail} aria-labelledby="selected-day">
        <h2 id="selected-day">{selectedLabel}</h2>
        {selectedItems.length ? <ul className={s.items}>{selectedItems.map(item => <li key={item.type + item.id}>
          <time>{item.time ? item.time.slice(0, 5) : "Dia todo"}</time>
          <div><small>{item.type}</small><strong>{item.link ? <Link href={item.link}>{item.title}</Link> : item.title}</strong>{item.subtitle && <span>{item.subtitle}</span>}</div>
        </li>)}</ul> : <p className={s.muted}>Nada marcado para este dia.</p>}

        {profile && (info?.reason
          ? <div className={s.block}><p><strong>Data bloqueada</strong> · {reasons.find(([k]) => k === info.reason)?.[1]}{info.note ? ` · ${info.note}` : ""}</p><p className={s.muted}>Clientes veem esta data como indisponível.</p>
              <ActionForm action={setDateBlock} className={s.inlineForm} submitLabel="Desbloquear data"><input type="hidden" name="provider_id" value={profile.id}/><input type="hidden" name="date" value={selected}/><input type="hidden" name="remove" value="yes"/></ActionForm></div>
          : <details className={s.action}><summary>Bloquear esta data</summary><p className={s.muted}>Use quando você não puder atender neste dia. Clientes veem só que a data está indisponível; o motivo fica privado.</p>
              <ActionForm action={setDateBlock} className={s.form} submitLabel="Bloquear data"><input type="hidden" name="provider_id" value={profile.id}/><input type="hidden" name="date" value={selected}/>
                <label>Motivo<select name="reason">{reasons.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                <label>Observação (opcional)<input name="note" maxLength={1000}/></label></ActionForm></details>)}

        <details className={s.action}><summary>Marcar compromisso</summary><p className={s.muted}>Reuniões, visitas técnicas e degustações.</p><RecordForm resource="appointments" options={options} preset={{ appointment_date: selected }}/></details>
      </section>
    </div>
  </WorkspaceShell>;
}
