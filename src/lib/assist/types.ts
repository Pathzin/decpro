export const assistTools = {
  get_event_summary: "Resumo do evento",
  get_pending_tasks: "Pendências e tarefas atrasadas",
  get_budget_summary: "Orçamento disponível",
  get_upcoming_events: "Próximos eventos",
  get_pending_followups: "Follow-ups e propostas sem resposta",
  get_contract_summary: "Contratos e próximos pagamentos",
  get_inventory_conflicts: "Conflitos do acervo",
  get_guest_summary: "Confirmações de convidados",
  search_available_providers: "Profissionais disponíveis",
  get_operation_summary: "Separação e retorno de materiais",
  get_notification_summary: "Resumo das notificações",
} as const;
export type AssistTool = keyof typeof assistTools;
export type AssistContext = { tool: AssistTool; as_of: string; data: unknown; limited: boolean };
export type AssistState = { error?: string; answer?: string; context?: AssistContext };
export const clientTools: AssistTool[] = ["get_event_summary", "get_pending_tasks", "get_budget_summary", "get_upcoming_events", "get_contract_summary", "get_guest_summary", "search_available_providers", "get_notification_summary"];
export const staffTools: AssistTool[] = (Object.keys(assistTools) as AssistTool[]).filter(tool => tool !== "search_available_providers");
export const independentTools: AssistTool[] = ["get_event_summary", "get_pending_tasks", "get_upcoming_events", "get_contract_summary", "get_notification_summary"];
