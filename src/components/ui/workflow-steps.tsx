export function WorkflowSteps({ planChosen, paid }: { planChosen: boolean; paid: boolean }) {
  return <ol className="workflow-steps" aria-label="Etapas de acesso"><li className="completed"><span aria-hidden="true">✓</span><strong>Cadastro</strong><small>Concluído</small></li><li className={paid ? "completed" : "current"}><span aria-hidden="true">{paid ? "✓" : "2"}</span><strong>{planChosen ? "Pagamento" : "Plano"}</strong><small>{paid ? "Confirmado" : "Em andamento"}</small></li><li><span aria-hidden="true">3</span><strong>Acesso</strong><small>Aguardando liberação</small></li></ol>;
}
