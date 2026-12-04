// Idempotent QA seed for the Supabase TEST project in .env.local. Creates only @qa.test accounts.
// Reuses the app's own RPCs (signup, publication, upload, proposals, chat, contracts) as each user.
// Usage: node scripts/qa/seed.mjs   (passwords live only in the git-ignored .env.qa)
import { createHash, randomUUID } from 'node:crypto';
import { qaEnv, serviceClient, signIn, call, qaUsers, cnpj, sql, lit } from './lib.mjs';
import { PROVIDERS, CLIENTS, TEAM_MEMBER, ADMIN, GUESTS, date } from './fixtures.mjs';
import { generate } from './images.mjs';

const env = qaEnv(), admin = serviceClient(env), LEGAL = { p_terms_version: '2026-11-30', p_privacy_version: '2026-11-30' };
const key = text => { const h = createHash('sha1').update('qa:' + text).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };
const log = (...parts) => console.log(...parts);
const rows = query => sql(env, query), row = query => rows(query)[0] || null;

const existing = new Map((await qaUsers(admin)).map(user => [user.email.toLowerCase(), user]));
async function ensureUser(email, full_name, metadata = {}) {
  if (existing.has(email)) return existing.get(email);
  const { data, error } = await admin.auth.admin.createUser({ email, password: env.QA_PASSWORD, email_confirm: true, user_metadata: { full_name, ...metadata } });
  if (error) throw new Error(`createUser ${email}: ${error.message}`);
  existing.set(email, data.user);
  return data.user;
}

async function ensureProvider(p) {
  const user = await ensureUser(p.email, p.name, { provider_category_id: p.category });
  const client = await signIn(env, p.email);
  const membershipOf = () => row(`select organization_id from public.organization_members where user_id=${lit(user.id)} order by created_at limit 1`);
  let membership = membershipOf();
  if (!membership) {
    // Same order as the provider signup action in src/app/auth/actions.ts.
    await call(client, 'decpro_record_legal_acceptance', { ...LEGAL, p_channel: 'provider_signup' });
    await call(client, 'create_organization', { p_name: p.company, p_document_number: cnpj(p.index + 1), p_phone: `+55119${String(70000000 + p.index * 1301).slice(0, 8)}`, p_office_address: `Rua das Acácias, ${100 + p.index} - Centro, ${p.city} - ${p.state}, CEP 01000-000` });
    await call(client, 'decpro_save_identity', { p_full_name: p.name });
    await call(client, 'decpro_initialize_workspace_provider', { p_category: p.category });
    membership = membershipOf();
  }
  const org = membership.organization_id;
  // Admin release (same update decpro_admin_set_workspace_access performs) without the admin challenge.
  sql(env, `update public.organizations set status='active' where id=${lit(org)} and status<>'active'`);
  const profile = row(`select id,active and public_discovery as active,avatar_path,cover_path from public.provider_profiles where organization_id=${lit(org)}`);
  const pid = profile.id;
  const have = row(`select count(*)::int n from public.provider_portfolio where provider_id=${lit(pid)}`).n;
  const uploads = [...(!profile.avatar_path ? ['avatar'] : []), ...(!profile.cover_path ? ['cover'] : []), ...Array(Math.max(0, p.images - have)).fill('portfolio')];
  for (const [n, kind] of uploads.entries()) {
    const image = await generate(p.company, kind === 'portfolio' ? `Portfólio ${have + n + 1} · ${p.city}` : p.name, p.index * 11 + have + n, kind === 'avatar' ? '1:1' : kind === 'cover' ? '16:9' : undefined);
    if (!await call(client, 'decpro_take_provider_upload', { p_provider: pid })) throw new Error('upload rate limit');
    const path = `${pid}/${randomUUID()}.optimized.webp`, bucket = client.storage.from('decpro-providers');
    for (const [name, bytes] of [[path, image.original], [path.replace('.optimized.webp', '.thumb.webp'), image.thumbnail]]) {
      const { error } = await bucket.upload(name, bytes, { contentType: 'image/webp', upsert: false });
      if (error) throw new Error(`storage upload: ${error.message}`);
    }
    await call(client, 'decpro_save_provider_image', { p_provider: pid, p_path: path, p_kind: kind, p_caption: kind === 'portfolio' ? `${p.company} — trabalho ${have + n + 1} (${image.ratio})` : '' });
  }
  if (!profile.active) await call(client, 'decpro_save_publish_provider', {
    p_organization: org, p_id: pid, p_publish: true,
    p_data: { owner_user_id: '', professional_name: p.name, company_name: p.company, category_id: p.category, description: p.description, experience_years: String(3 + p.index % 12), phone: '', whatsapp: '', city: p.city, state: p.state, opening_hours: 'Seg a sáb, 9h às 19h', starting_price: String(p.price), availability: 'available', active: true, event_types: ['Casamento', 'Aniversário', 'Corporativo'], areas: [] },
  });
  return { ...p, user, client, org, pid, uploaded: uploads.length };
}

async function ensureClient(c) {
  const user = await ensureUser(c.email, c.name);
  const client = await signIn(env, c.email);
  if (!row(`select user_id from public.client_profiles where user_id=${lit(user.id)}`)) {
    // Same order as signupClient in src/app/cadastro/cliente/actions.ts.
    await call(client, 'decpro_record_legal_acceptance', { ...LEGAL, p_channel: 'client_signup' });
    await call(client, 'decpro_save_identity', { p_full_name: c.name });
    await call(client, 'decpro_register_client_account');
    await call(client, 'decpro_save_client', { p_full_name: c.name, p_phone: '+5511988887777', p_city: c.city, p_state: c.state, p_budget: c.budget, p_event_date: date(c.days), p_event_type: c.event_type, p_guests: c.guests });
  }
  const event = await call(client, 'decpro_client_personal_event').catch(() => null) || await call(client, 'decpro_client_save_event', { p_event: null, p_data: {} });
  return { ...c, user, client, event: typeof event === 'object' && event ? event.id || event : event };
}

const byCategory = {};
log('Fornecedores:');
for (const p of PROVIDERS) { byCategory[p.category] = await ensureProvider(p); log(`  ${p.category.padEnd(17)} ${p.email}  +${byCategory[p.category].uploaded} imagens`); }

// Company with two members: the ceremonial provider gains a team member (same membership row the admin invite writes).
const member = await ensureUser(TEAM_MEMBER.email, TEAM_MEMBER.name);
sql(env, `insert into public.organization_members(organization_id,user_id,role) select ${lit(byCategory.ceremonial.org)},${lit(member.id)},'member' where not exists(select 1 from public.organization_members where user_id=${lit(member.id)})`);
const adminUser = await ensureUser(ADMIN.email, ADMIN.name);
sql(env, `insert into public.platform_admins(user_id) values(${lit(adminUser.id)}) on conflict do nothing`);

const clients = [];
for (const c of CLIENTS) clients.push(await ensureClient(c));

async function quote(c, p, { propose, accept, notes }) {
  const request = await call(c.client, 'decpro_request_commercial_quote', { p_provider: p.pid, p_key: key(`req:${c.email}:${p.category}`), p_data: { service: p.company, event_type: c.event_type, event_date: date(c.days), city: c.city, state: c.state, guests: String(c.guests), budget: String(Math.round(c.budget / 4)), notes, service_details: {} } });
  if (!propose) return { request };
  const lead = row(`select id from public.commercial_leads where provider_id=${lit(p.pid)} and client_user_id=${lit(c.user.id)} order by received_at limit 1`);
  const quoteId = await call(p.client, 'decpro_create_proposal', { p_organization: p.org, p_lead: lead.id, p_key: key(`quote:${c.email}:${p.category}`) });
  const readQuote = () => row(`select proposal_state,current_version,accepted_at from public.quotes where id=${lit(quoteId)}`);
  let q = readQuote();
  if (q.proposal_state === 'draft' || !q.current_version || q.proposal_state == null) {
    await call(p.client, 'decpro_save_and_send_proposal', { p_organization: p.org, p_quote: quoteId, p_version: q.current_version || 1, p_data: { title: `${p.company} — ${c.event_type}`, description: p.description, terms: 'Proposta fictícia de QA.', notes: '', expires_on: date(30), discount: '0', suggested_deposit: String(Math.round(p.price * 0.3)), items: [{ description: 'Serviço principal', quantity: '1', unit_price: String(p.price * 3), discount: '0' }, { description: 'Deslocamento', quantity: '1', unit_price: '350', discount: '0' }] } });
    q = readQuote();
  }
  if (accept && !q.accepted_at) await call(c.client, 'decpro_respond_proposal', { p_quote: quoteId, p_version: q.current_version, p_response: 'accepted', p_note: null, p_reason: null, p_external: false });
  return { request, quoteId };
}

async function chat(c, p, lines) {
  const conversation = await call(c.client, 'decpro_start_conversation', { p_provider: p.pid });
  const sent = row(`select count(*)::int n from public.messages where conversation_id=${lit(conversation)}`).n;
  if (!sent) for (const [side, text] of lines) await call(side === 'c' ? c.client : p.client, 'decpro_send_message', { p_conversation: conversation, p_content: text });
  await call(c.client, 'decpro_read_messages', { p_conversation: conversation }); // client read receipts; provider side stays unread
  return conversation;
}

async function contract(c, p, conversation, { accept, share }) {
  let current = row(`select id,status,share_planning from public.client_contracts where client_id=${lit(c.user.id)} and provider_id=${lit(p.pid)} order by created_at limit 1`);
  if (!current) {
    const id = await call(p.client, 'decpro_create_contract', { p_conversation: conversation, p_description: `${p.company} para ${c.event_type.toLowerCase()} de ${c.name.split(' ')[0]}`, p_total: p.price * 3, p_deposit_type: 'percent', p_deposit_value: 30, p_due: date(c.days - 10), p_event: null, p_days_before: null });
    current = { id, status: 'proposed', share_planning: false };
  }
  if (accept && current.status === 'proposed') await call(c.client, 'decpro_accept_contract', { p_contract: current.id });
  if (accept && current.share_planning !== share) await call(c.client, 'decpro_client_share_planning', { p_contract: current.id, p_share: share });
  return current.id;
}

const [c1, c2, c3] = clients, P = byCategory;
await quote(c1, P.ceremonial, { propose: true, accept: true, notes: 'Precisamos de cerimonial completo e roteiro.' });
await quote(c1, P.buffet, { propose: true, accept: false, notes: 'Jantar servido para 180 pessoas.' });
await quote(c1, P.photographer, { propose: false, notes: 'Cobertura da cerimônia e festa.' });
await quote(c2, P.dj, { propose: true, accept: true, notes: 'Festa de 40 anos, pista a noite toda.' });
await quote(c2, P.venue, { propose: true, accept: false, notes: 'Salão para 90 convidados.' });
await quote(c3, P.decorator, { propose: false, notes: 'Decoração clean em verde e branco.' });
const k1 = await chat(c1, P.ceremonial, [['c', 'Oi Marina! Vimos seu perfil e adoramos.'], ['p', 'Que bom, Mariana! Vamos marcar uma conversa?'], ['c', 'Pode ser na quinta às 19h?'], ['p', 'Combinado. Envio a proposta hoje.']]);
const k2 = await chat(c2, P.dj, [['c', 'Você toca anos 90?'], ['p', 'Toco sim, monto o repertório com você.']]);
const k3 = await chat(c3, P.florist, [['c', 'Quais flores vocês têm em junho?'], ['p', 'Peônias e rosas inglesas. Posso mandar opções.']]);
await chat(c1, P.buffet, [['c', 'O cardápio inclui opção vegana?'], ['p', 'Inclui, com duas entradas e um prato principal.']]);
await contract(c1, P.ceremonial, k1, { accept: true, share: true });
await contract(c2, P.dj, k2, { accept: true, share: false });
await contract(c3, P.florist, k3, { accept: false });

for (const [n, name] of GUESTS.entries()) await call(c1.client, 'decpro_save_event_guest', { p_event: c1.event, p_id: null, p_key: key(`guest:${name}`), p_data: { full_name: name, phone: '', email: '', group_id: '', table_id: '', rsvp: ['confirmed', 'pending', 'declined', 'maybe'][n % 4], companions: String(n % 3), age_group: 'adult', dietary: '', notes: '' } });

const withImages = row(`select count(*)::int n from public.provider_profiles p where p.id in (${Object.values(P).map(p => lit(p.pid)).join(',')}) and p.active and p.public_discovery and (select count(*) from public.provider_portfolio x where x.provider_id=p.id)>=6`).n;
log(`\nClientes: ${clients.map(c => c.email).join(', ')}\nEquipe: ${byCategory.ceremonial.email} + ${TEAM_MEMBER.email}\nAdmin: ${ADMIN.email}`);
log(`Fornecedores publicados com 6+ imagens: ${withImages}/${PROVIDERS.length}`);
for (const p of Object.values(P)) await p.client.auth.signOut({ scope: 'local' });
for (const c of clients) await c.client.auth.signOut({ scope: 'local' });
if (withImages !== PROVIDERS.length) process.exitCode = 1;
