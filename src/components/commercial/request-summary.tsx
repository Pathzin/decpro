import type { LeadDetail } from "@/lib/commercial/types";
import s from "./commercial.module.css";

const labels: Record<string, string> = { service: "Serviço", event_type: "Evento", event_date: "Data", city: "Cidade", state: "UF", guests: "Convidados", budget: "Orçamento" };
export function RequestSummary({ request }: { request: LeadDetail["requests"][number] }) {
  const data = request.request_data;
  const details = data.service_details && typeof data.service_details === "object" && !Array.isArray(data.service_details) ? data.service_details as Record<string, unknown> : {};
  const fields = Array.isArray(data.service_fields) ? data.service_fields : [];
  return <div className={s.snapshotNotice}><strong>Solicitação recebida pelo DecPro</strong>
    <p>{Object.entries(labels).flatMap(([key, label]) => {
      const value = data[key];
      return (typeof value === "string" && value.trim()) || typeof value === "number" ? [`${label}: ${value}`] : [];
    }).join(" · ")}</p>
    <dl className="detail-grid">{fields.map((field, index) => {
      if (!field || typeof field !== "object" || !("key" in field) || !("label" in field) || typeof field.key !== "string" || typeof field.label !== "string") return null;
      const value = details[field.key];
      return typeof value === "string" && value.trim() ? <div key={index}><dt>{field.label}</dt><dd>{value}</dd></div> : null;
    })}</dl>
    {typeof data.notes === "string" && data.notes && <p>{data.notes}</p>}
  </div>;
}
