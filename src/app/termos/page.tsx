import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL_VERSIONS } from "@/lib/legal";

export const metadata: Metadata = { title: "Termos de uso | Romam", description: "Regras de uso do Romam para quem organiza eventos e para profissionais de eventos." };

const version = LEGAL_VERSIONS.terms.split("-").reverse().join("/");

export default function Page() {
  return <main style={{ maxWidth: 850, margin: "auto", padding: "2rem", lineHeight: 1.8 }}>
    <Link href="/">← Romam</Link>
    <h1>Termos de uso</h1>
    <p>Versão de {version}. Minuta técnica sujeita à revisão jurídica antes do lançamento.</p>

    <h2>O serviço</h2>
    <p>O Romam oferece descoberta de profissionais de eventos, comunicação entre participantes autorizados, planejamento e gestão de eventos. Recomendações, disponibilidade e reputação derivam dos registros existentes e não garantem contratação ou realização do evento.</p>

    <h2>Conta e aceite</h2>
    <p>Para criar uma conta é preciso ter 18 anos ou mais, informar dados verdadeiros e aceitar estes Termos. Registramos a versão aceita, a data e a hora. Quando estes Termos mudarem de forma relevante, pediremos um novo aceite; quem não concordar pode encerrar a conta. Você é responsável pelo sigilo da sua senha.</p>

    <h2>Pagamentos e contratos</h2>
    <p>O Romam não gera cobranças nem processa, guarda ou repassa dinheiro. Contratos, parcelas e recebimentos registrados representam acordos e pagamentos feitos diretamente entre cliente e profissional. Aceitar uma proposta reserva o valor no orçamento do evento; não registra pagamento nem exige assinatura.</p>

    <h2>Profissionais e empresas</h2>
    <p>Cada cadastro de profissional passa por análise antes da liberação. O profissional responde pelos serviços que oferece, pelo conteúdo do seu perfil e por ter autorização para publicar fotos e dados.</p>
    <p>Ao cadastrar clientes, convidados, contratos ou equipe, a empresa é a controladora desses dados pessoais e deve ter base legal para tratá-los. O Romam atua como operador: trata esses dados só para prestar o serviço, conforme as instruções da empresa e a <Link href="/privacidade">Política de Privacidade</Link>, mantém medidas de segurança, avisa a empresa sobre incidentes que a afetem e elimina ou devolve os dados ao fim do contrato, salvo guarda exigida por lei.</p>

    <h2>Uso permitido</h2>
    <p>Não use o serviço para acessar recursos de outra pessoa, publicar dados pessoais sem autorização, enviar conteúdo ilegal ou enganoso, ou comprometer a disponibilidade do sistema. Podemos suspender contas que descumpram estes Termos, com aviso e possibilidade de contestação, salvo risco imediato.</p>

    <h2>Encerramento</h2>
    <p>Você pode pedir o encerramento da conta em <Link href="/conta/privacidade">Seus dados e sua privacidade</Link>. Dados que a lei manda guardar, ou necessários para defesa em processos, ficam bloqueados para outros usos até o fim do prazo.</p>

    <h2>Pendências antes do lançamento</h2>
    <p>Identificação da empresa responsável, condições comerciais, suporte, limites de responsabilidade e foro serão definidos com a assessoria jurídica e publicados nesta página.</p>
    <Link href="/privacidade">Política de Privacidade</Link>
  </main>;
}
