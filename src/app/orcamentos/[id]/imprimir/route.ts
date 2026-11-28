import { requireActiveWorkspace } from "@/lib/workspace/access";
import { getRecord } from "@/lib/workspace/queries";
import { day,money } from "@/lib/workspace/catalog";
const escape = (value: unknown) => String(value ?? "").replace(/[&<>"']/g,char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));
// Document export is streamed in bounded batches; ordinary presentation stays paged.
export async function GET(request: Request,{params}: {params:Promise<{id:string}>}) {
  const workspace = await requireActiveWorkspace(),{id} = await params;
  const nonce = escape(request.headers.get("x-nonce") || "");
  const quote = await getRecord(workspace,"quotes",id);
  if(quote.is_commercial)return Response.redirect(new URL(`/comercial/propostas/${id}`,request.url),307);
  const event = await getRecord(workspace,"events",String(quote.event_id));
  const encoder = new TextEncoder(); let started=false,offset=0,cancelled=false;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if(cancelled) return;
      if(!started) {started=true;controller.enqueue(encoder.encode(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Proposta Romam</title><style>@import url('https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600&family=Rufina:wght@400;700&display=swap');body{font-family:'Google Sans Flex',Arial,sans-serif;color:#252525;max-width:900px;margin:40px auto;padding:24px}h1{font-family:Rufina,Georgia,serif;font-weight:400}table{width:100%;border-collapse:collapse;margin:30px 0}th,td{padding:12px 8px;border-bottom:1px solid #E8E3DC;text-align:left}td:not(:first-child){font-variant-numeric:tabular-nums}thead{display:table-header-group}tr{break-inside:avoid}dl{margin-left:auto;max-width:320px}dl div{display:flex;justify-content:space-between;padding:8px}dt,dd{margin:0}footer{margin-top:40px;color:#73706B}@media print{body{margin:0}}</style></head><body><header><img src="/branding/logo-romam-logo-stacked.png" width="90" alt="Romam"><p>${escape(workspace.organization.name)}</p><h1>${escape(quote.title)}</h1><p>${escape(event.principal_name)} · ${escape(day(event.event_date))} · ${escape(event.venue)}</p></header><table><thead><tr><th>Descrição</th><th>Qtd.</th><th>Unitário</th><th>Total</th></tr></thead><tbody>`));return;}
      const {data,error} = await workspace.supabase.from("quote_items").select("id,description,quantity,unit_price,total").eq("organization_id",workspace.organization.id).eq("quote_id",id).order("created_at",{ascending:false}).order("id").range(offset,offset+99).abortSignal(request.signal);
      if(cancelled) return;
      if(error){console.error("Romam print query",{code:error.code});controller.enqueue(encoder.encode('</tbody></table><p>Não foi possível concluir o documento. Tente novamente.</p></body></html>'));controller.close();return;}
      controller.enqueue(encoder.encode((data || []).map(item => `<tr><td>${escape(item.description)}</td><td>${escape(item.quantity)}</td><td>${escape(money(item.unit_price))}</td><td>${escape(money(item.total))}</td></tr>`).join("")));
      offset+=100;
      if((data || []).length<100) {const current = await getRecord(workspace,"quotes",id); if(current.updated_at !== quote.updated_at) {controller.enqueue(encoder.encode("</tbody></table><p>A proposta mudou durante a preparacao. Atualize e tente novamente.</p></body></html>"));controller.close();return;} controller.enqueue(encoder.encode(`</tbody></table><dl><div><dt>Subtotal</dt><dd>${escape(money(quote.subtotal))}</dd></div><div><dt>Desconto</dt><dd>${escape(money(quote.discount))}</dd></div><div><dt>Total</dt><dd>${escape(money(quote.total))}</dd></div></dl><p>Validade: ${escape(day(quote.expires_on))}</p><p>${escape(quote.notes)}</p><footer>Preparado com cuidado por ${escape(workspace.fullName)}.</footer><script nonce="${nonce}">document.fonts.ready.then(()=>window.print())</script></body></html>`));controller.close();}
    },cancel(){cancelled=true;}
  });
  return new Response(stream,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
}
