// Single source for what each provider panel shows. Capabilities in
// category-capabilities.ts still gate data and actions; modules only decide
// presentation (menu items and event tabs). Hiding a module is not authorization.
export type Archetype="planning"|"venue_food"|"media"|"music"|"decor"|"rental"|"beauty"|"other";
export type PanelModule="commercial"|"global_planning"|"client_events"|"event_decor"|"event_reservations";

export const categoryArchetype:Record<string,Archetype>={
 ceremonial:"planning",
 venue:"venue_food",buffet:"venue_food",cooks:"venue_food",sweets:"venue_food",bartender:"venue_food",
 photographer:"media",filmmaker:"media",
 dj:"music",band:"music",
 decorator:"decor",florist:"decor",
 furniture_rental:"rental",car_rental:"rental",lighting:"rental",formalwear:"rental",
 makeup:"beauty",hairdressers:"beauty",
 invitations:"other",security:"other",other:"other",
};

// "client_events" leads every contracted provider to the shared checklist and
// day schedule; "global_planning" is the same route, labelled for the planner.
export const archetypeModules:Record<Archetype,PanelModule[]>={
 planning:["commercial","global_planning"],
 venue_food:["commercial","client_events"],
 media:["commercial","client_events"],
 music:["commercial","client_events"],
 decor:["commercial","client_events","event_decor"],
 rental:["commercial","client_events","event_reservations"],
 // Solo services: "Comercial e clientes" repeated "Orçamentos".
 beauty:["client_events"],
 other:["client_events"],
};

export function archetypeOf(category:string|null|undefined):Archetype{return categoryArchetype[category??""]??"other";}
export function panelModules(category:string|null|undefined):Set<PanelModule>{return new Set(archetypeModules[archetypeOf(category)]);}
