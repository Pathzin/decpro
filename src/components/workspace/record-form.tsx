import { RelationSelect } from "./relation-select";
import { ActionForm } from "@/components/action-form";
import { RelationHint } from "./relation-hint";
import { saveRecord, deleteRecord, changeRecordStatus } from "@/app/workspace-actions";
import { definitions, label, type Resource, type Row } from "@/lib/workspace/catalog";
import { Input, Select, Textarea } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/modal";
export function RecordForm({ resource, row, options, preset = {} }: { resource: Resource; row?: Row; options: Partial<Record<Resource, Row[]>>; preset?: Record<string, string> }) {
  return <ActionForm action={saveRecord} pendingLabel="Salvando…" submitLabel={row ? "Salvar alterações" : "Cadastrar"} className="record-form"><Input type="hidden" name="resource" value={resource} />{row && <Input type="hidden" name="id" value={row.id} />}<div className="field-grid">{definitions[resource].fields.map(field => {
    const value = preset[field.name] ?? row?.[field.name] ?? (field.options?.[0] || (["sort_order", "discount"].includes(field.name) ? 0 : ""));
    if (preset[field.name]) return <Input key={field.name} type="hidden" name={field.name} value={preset[field.name]} />;
    return <label key={field.name} className={field.type === "textarea" || field.type === "image" ? "wide-field" : undefined}>{field.label}{field.required ? " *" : ""}{field.relation ? <RelationSelect resource={field.relation} name={field.name} label={field.label} value={String(value)} required={field.required} initial={options[field.relation] || []} /> : field.type === "select" ? <Select name={field.name} defaultValue={String(value)} required={field.required}><option value="">Selecione</option>{field.options?.map(option => <option key={option} value={option}>{label(option)}</option>)}</Select> : field.type === "textarea" ? <Textarea name={field.name} defaultValue={String(value)} maxLength={5000} required={field.required} rows={3} /> : field.type === "image" ? <><Input type="file" name={field.name} accept="image/jpeg,image/png,image/webp" required={field.required && !row} />{row?.[field.name] && resource !== "event_references" ? <span className="inline-check"><Input type="checkbox" name="remove_image" value="yes" /> Remover fotografia atual</span> : null}</> : <Input name={field.name} type={field.type || "text"} defaultValue={String(value)} required={field.required} min={field.min} max={field.max} step={field.type === "number" ? field.integer ? "1" : "0.01" : undefined} maxLength={field.type === "number" ? undefined : 500} />}</label>;
  })}</div>{definitions[resource].fields.filter(field => field.relation && !preset[field.name] && !(options[field.relation] || []).length).map(field => <RelationHint key={field.name} resource={field.relation!} />)}</ActionForm>;
}
export function DeleteForm({ resource, id }: { resource: Resource; id: string }) {
  return <div className="delete-panel"><ConfirmDialog title="Excluir registro?" trigger="Excluir registro"><ActionForm action={deleteRecord} submitLabel="Confirmar exclusão" className="record-form danger-form"><Input type="hidden" name="resource" value={resource} /><Input type="hidden" name="id" value={id} /><p>Esta ação não pode ser desfeita. Registros dependentes poderão ser removidos; vínculos financeiros impedem a exclusão.</p><label className="inline-check"><Input type="checkbox" name="confirm" value="yes" required /> Quero excluir este registro</label></ActionForm></ConfirmDialog></div>;
}
export function StatusForm({ resource, row }: { resource: "event_tasks" | "transactions"; row: Row }) {
  const status = resource === "event_tasks" ? row.status === "concluido" ? "pendente" : "concluido" : "pago";
  return <ActionForm action={changeRecordStatus} submitLabel={resource === "transactions" ? "Marcar pago" : status === "concluido" ? "Concluir tarefa" : "Reabrir tarefa"} className="small-action"><Input type="hidden" name="resource" value={resource} /><Input type="hidden" name="id" value={row.id} /><Input type="hidden" name="status" value={status} /></ActionForm>;
}
