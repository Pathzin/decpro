import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL_VERSIONS } from "@/lib/legal";

export const metadata: Metadata = { title: "Política de Privacidade | Romam", description: "Como o Romam trata dados pessoais: finalidades, bases legais, cookies, compartilhamento, retenção e direitos do titular (LGPD)." };

const cell = { border: "1px solid #D8D2C8", padding: ".5rem .75rem", verticalAlign: "top", textAlign: "left", overflowWrap: "anywhere" } as const;
const table = { width: "100%", borderCollapse: "collapse", fontSize: ".95rem", lineHeight: 1.5, tableLayout: "fixed" } as const;
const version = LEGAL_VERSIONS.privacy.split("-").reverse().join("/");

const purposes = [
  ["Conta e acesso", "Nome, e-mail, senha (guardada só como hash) e sessão", "Execução de contrato (art. 7º, V)"],
  ["Perfil de quem celebra", "Telefone, cidade, estado, data e tipo do evento, orçamento e número de convidados", "Execução de contrato (art. 7º, V)"],
  ["Perfil e empresa do profissional", "Nome da empresa, CPF ou CNPJ, telefone, área de atuação, serviços e portfólio", "Execução de contrato (art. 7º, V); a publicação do perfil é decisão do profissional"],
  ["Análise de fornecedores", "Dados do cadastro e, quando pedido, imagem de documento", "Legítimo interesse na prevenção a fraudes (art. 7º, IX), com avaliação documentada"],
  ["Conversas, propostas, contratos e pagamentos registrados", "Mensagens, valores, datas, parcelas e comprovantes informados", "Execução de contrato (art. 7º, V) e exercício regular de direitos (art. 7º, VI)"],
  ["Convidados e confirmação de presença", "Nome, contato, acompanhantes, faixa etária e restrições alimentares informados por quem organiza o evento", "Tratados em nome de quem organiza o evento, que define a finalidade"],
  ["Localização aproximada", "Coordenadas do aparelho, só quando você toca em “usar minha localização” e autoriza no navegador", "Consentimento (art. 7º, I), revogável nas permissões do navegador"],
  ["Segurança e registros de acesso", "Endereço IP, data e hora de acesso e eventos de segurança", "Obrigação legal (Marco Civil da Internet, art. 15) e legítimo interesse em segurança"],
] as const;

const cookies = [
  ["sb-…-auth-token", "Mantém você conectado(a) com segurança", "Essencial", "Enquanto a sessão estiver ativa"],
  ["decpro-invite-{evento}", "Libera o site de um evento privado depois de abrir o convite", "Essencial", "30 dias"],
  ["decpro-admin-login e decpro-admin-challenge", "Verificação adicional da equipe administrativa", "Essencial (somente equipe)", "Até 10 minutos"],
] as const;

const processors = [
  ["Supabase", "Banco de dados, autenticação e armazenamento de arquivos", "Operador"],
  ["Vercel", "Hospedagem e entrega do site", "Operador"],
  ["Geoapify", "Converte coordenadas em cidade, sem receber sua identidade", "Operador"],
] as const;

export default function Page() {
  return <main style={{ maxWidth: 850, margin: "auto", padding: "2rem clamp(1rem, 4vw, 2rem)", lineHeight: 1.8 }}>
    <Link href="/">← Romam</Link>
    <h1>Política de Privacidade</h1>
    <p>Versão de {version}. Minuta técnica sujeita à revisão jurídica antes do lançamento.</p>

    <h2>Quem é o responsável</h2>
    <p>O Romam é o controlador dos dados das contas, do marketplace e dos perfis. Razão social, CNPJ, endereço e o contato do encarregado (ou canal de privacidade) serão publicados aqui antes do lançamento. Até lá, use <Link href="/conta/privacidade">Seus dados e sua privacidade</Link>.</p>
    <p>Quando uma empresa usa o Romam para gerir os próprios clientes, convidados e contratos, essa empresa é a controladora desses dados e o Romam atua como operador, seguindo as instruções dela.</p>

    <h2>Quais dados usamos, para quê e com qual base legal</h2>
    <table style={table}><thead><tr><th style={cell}>Finalidade</th><th style={cell}>Dados</th><th style={cell}>Base legal (LGPD)</th></tr></thead>
      <tbody>{purposes.map(([purpose, data, basis]) => <tr key={purpose}><td style={cell}>{purpose}</td><td style={cell}>{data}</td><td style={cell}>{basis}</td></tr>)}</tbody></table>
    <p>Restrições alimentares podem revelar informações de saúde ou religião, que são dados sensíveis. Informe só o necessário para o serviço do evento; elas ficam visíveis apenas para a equipe e para quem organiza o evento. Dados de crianças incluídos em listas de convidados são tratados no seu melhor interesse e nunca aparecem publicamente.</p>
    <p>O Romam não vende dados, não usa publicidade direcionada e não toma decisões automatizadas sobre você. As buscas do site geram apenas contagens agregadas, sem texto da busca, IP ou identidade.</p>

    <h2>Cookies</h2>
    <p>Usamos somente cookies essenciais ao funcionamento do site. Não usamos cookies de analytics, publicidade ou rastreamento; por isso não pedimos consentimento para cookies. Se isso mudar, você poderá aceitar ou recusar antes de qualquer coleta.</p>
    <table style={table}><thead><tr><th style={cell}>Cookie</th><th style={cell}>Para que serve</th><th style={cell}>Tipo</th><th style={cell}>Duração</th></tr></thead>
      <tbody>{cookies.map(([name, use, kind, time]) => <tr key={name}><td style={cell}><code>{name}</code></td><td style={cell}>{use}</td><td style={cell}>{kind}</td><td style={cell}>{time}</td></tr>)}</tbody></table>
    <p>O app instalado no celular guarda apenas arquivos públicos do site e uma página offline genérica, nunca dados da sua conta.</p>

    <h2>Compartilhamento</h2>
    <p>Profissionais e clientes só veem o que a relação entre vocês permite: perfis publicados, pedidos de orçamento, conversas e propostas. Sites de eventos começam privados. Também contamos com estes operadores:</p>
    <table style={table}><thead><tr><th style={cell}>Empresa</th><th style={cell}>Serviço</th><th style={cell}>Papel</th></tr></thead>
      <tbody>{processors.map(([name, service, role]) => <tr key={name}><td style={cell}>{name}</td><td style={cell}>{service}</td><td style={cell}>{role}</td></tr>)}</tbody></table>
    <p>Links para WhatsApp, Instagram, Google Maps e Waze abrem esses serviços, que seguem as próprias políticas.</p>

    <h2>Transferência internacional</h2>
    <p>Alguns operadores podem processar dados fora do Brasil, inclusive nos Estados Unidos e na União Europeia. Transferências para a União Europeia seguem a decisão de adequação da ANPD (Resolução CD/ANPD nº 32/2026). Para os demais países, usamos as cláusulas-padrão contratuais da ANPD (Resolução CD/ANPD nº 19/2024) ou outro mecanismo previsto no art. 33 da LGPD.</p>

    <h2>Por quanto tempo guardamos</h2>
    <p>Mantemos os dados enquanto a conta estiver ativa e forem necessários à finalidade. Depois, eliminamos ou anonimizamos, exceto o que a lei manda guardar ou o que for preciso para defesa em processos: por exemplo, registros de acesso por 6 meses (Marco Civil, art. 15), contratos, recibos e o registro do seu aceite destes termos, mantidos bloqueados para outros usos. Convites de eventos expiram em 180 dias.</p>

    <h2>Segurança</h2>
    <p>Usamos conexão criptografada (HTTPS), criptografia dos dados armazenados pelo provedor, controle de acesso por conta e por empresa no banco de dados, arquivos privados com links temporários e verificação adicional para a equipe administrativa. Se ocorrer um incidente com risco relevante, avisaremos você e a ANPD nos prazos da Resolução CD/ANPD nº 15/2024.</p>

    <h2>Seus direitos</h2>
    <p>Pelo art. 18 da LGPD você pode confirmar se tratamos seus dados, acessá-los, corrigi-los, pedir anonimização, bloqueio ou eliminação do que for desnecessário, portabilidade, informação sobre compartilhamento e revogar consentimentos. Em <Link href="/conta/privacidade">Seus dados e sua privacidade</Link> você baixa uma cópia dos seus registros e abre pedidos, sem custo. Respondemos à confirmação simplificada de imediato e à declaração completa em até 15 dias, ou nos prazos aplicáveis a agentes de pequeno porte (Resolução CD/ANPD nº 2/2022). Você também pode reclamar à ANPD.</p>

    <h2>Idade</h2>
    <p>As contas do Romam são para maiores de 18 anos.</p>

    <h2>Alterações</h2>
    <p>Quando esta política mudar de forma relevante, avisaremos no site e, se necessário, pediremos uma nova confirmação.</p>
    <Link href="/termos">Termos de uso</Link>
  </main>;
}
