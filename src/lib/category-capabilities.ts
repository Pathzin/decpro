export type Capability = "services" | "proposals" | "contracts" | "finance" | "calendar" | "partnerships" | "inventory" | "logistics" | "global_planning";
export type ServiceField = {key:string;label:string;type?:"text"|"number"|"time"|"date"|"textarea"};
export type CategoryCapabilities = {category:string|null;capabilities:Capability[];fields:ServiceField[]};
export const coreCapabilities:Capability[]=["services","proposals","contracts","finance","calendar","partnerships"];
const fields=(labels:string):ServiceField[]=>labels.split(";").map((entry,index)=>{const [label,type]=entry.split(":");return {key:`detail_${index+1}`,label,type:(type||"text") as ServiceField["type"]};});
// This configuration seeds the database. Runtime authorization/configuration is
// resolved from the stored provider category, never from a submitted category.
export const categoryDefinitions:Record<string,{extra:Capability[];fields:ServiceField[]}>=Object.fromEntries([
 ["photographer",[],"Duração (horas):number;Cobertura;Pacote;Making of;Cerimônia;Recepção;Ensaio;Drone;Segundo fotógrafo;Número de profissionais:number;Álbum;Fotos impressas;Entrega digital;Prazo de entrega:date;Horas extras;Deslocamento;Shot list:textarea"],
 ["filmmaker",[],"Duração (horas):number;Cobertura;Pacote;Making of;Cerimônia;Recepção;Ensaio;Drone;Segundo cinegrafista;Número de profissionais:number;Entrega digital;Prazo de entrega:date;Horas extras;Deslocamento;Roteiro:textarea"],
 ["decorator",["inventory","logistics"],"Espaços;Estilo;Tema;Paleta;Referências;Mobiliário;Estruturas;Painéis;Mesas;Peças;Montagem:time;Desmontagem:time;Logística;Transporte;Ambientes;Itens alugados"],
 ["florist",["logistics"],"Buquê;Lapelas;Centros de mesa;Altar;Corredor;Recepção;Instalações;Quantidades:number;Espécies;Estilo;Paleta;Substituições;Entrega:time;Montagem:time;Desmontagem:time;Recipientes;Transporte"],
 ["buffet",["logistics"],"Convidados:number;Adultos:number;Crianças:number;Cardápio:textarea;Entradas;Pratos;Sobremesas;Bebidas;Bar;Restrições alimentares;Vegetariano;Vegano;Sem glúten;Degustação:date;Tipo de serviço;Garçons:number;Bartenders:number;Cozinha;Louças;Copos;Talheres;Itens incluídos;Valor por pessoa:number;Deslocamento;Prazo final de convidados:date"],
 ["venue",["logistics"],"Capacidade:number;Capacidade sentada:number;Ambientes;Cerimônia;Recepção;Área interna/externa;Estacionamento;Acessibilidade;Cozinha;Mobiliário;Climatização;Gerador;Horários;Montagem:time;Desmontagem:time;Regras:textarea;Fornecedores;Serviços inclusos;Endereço;Plano B para chuva"],
 ["ceremonial",["global_planning","logistics"],"Fornecedores contratados;Fornecedores pendentes;Orçamento global:number;Cronograma:textarea;Checklist:textarea;Convidados:number;Mesas:number;Responsáveis;Logística;Montagem:time;Cerimônia:time;Recepção:time"],
 ["dj",["logistics"],"Cerimônia;Recepção;Duração (horas):number;Músicos:number;Playlist:textarea;Músicas obrigatórias;Músicas proibidas;MC;Som;Microfones;Equipamentos;Iluminação fornecida;Energia;Rider:textarea;Montagem:time;Desmontagem:time;Horas extras;Deslocamento"],
 ["band",["logistics"],"Cerimônia;Recepção;Duração (horas):number;Músicos:number;Playlist:textarea;Músicas obrigatórias;Músicas proibidas;MC;Som;Microfones;Equipamentos;Energia;Rider:textarea;Montagem:time;Desmontagem:time;Horas extras;Deslocamento"],
 ["makeup",[],"Pessoas:number;Serviços;Maquiagem;Cabelo;Teste:date;Horário:time;Duração (horas):number;Local;Deslocamento;Assistentes:number;Retoques;Pacote"],
 ["hairdressers",[],"Pessoas:number;Serviços;Cabelo;Teste:date;Horário:time;Duração (horas):number;Local;Deslocamento;Assistentes:number;Retoques;Pacote"],
 ["sweets",["logistics"],"Convidados:number;Quantidade:number;Sabores;Recheios;Tamanho;Andares:number;Unidades:number;Estilo;Decoração;Restrições;Degustação:date;Entrega:time;Montagem:time;Refrigeração"],
 ["lighting",["inventory","logistics"],"Ambientes;Iluminação;Som;Palco;Estruturas;Equipamentos;Potência;Energia;Gerador;Mapa técnico:textarea;Montagem:time;Desmontagem:time;Equipe:number"],
 ["furniture_rental",["inventory","logistics"],"Produto;Quantidade:number;Entrega:date;Montagem:time;Retirada:date;Caução:number;Avarias:textarea;Devolução:date;Logística"],
 ["car_rental",["inventory","logistics"],"Veículo;Quantidade:number;Motorista;Entrega:date;Retirada:date;Caução:number;Avarias:textarea;Devolução:date;Trajeto"],
 ["cooks",["logistics"],"Convidados:number;Cardápio:textarea;Restrições alimentares;Cozinha;Equipe:number;Horário:time;Valor por pessoa:number;Deslocamento"],
 ["bartender",["logistics"],"Convidados:number;Bebidas;Cardápio:textarea;Bartenders:number;Copos;Gelo;Duração (horas):number;Montagem:time;Deslocamento"],
 ["formalwear",["inventory"],"Peça;Tamanho;Medidas;Prova:date;Retirada:date;Devolução:date;Ajustes;Caução:number"],
 ["invitations",[],"Quantidade:number;Formato;Papel;Estilo;Personalização;Prova:date;Entrega:date;Descrição:textarea"],
 ["security",[],"Equipe:number;Duração (horas):number;Acessos;Local;Horário:time;Plano de segurança:textarea"],
 ["other",[],"Serviço;Escopo:textarea;Quantidade:number;Duração;Entrega:date"]
].map(([id,extra,labels])=>[id,{extra:extra as Capability[],fields:fields(labels as string)}]));
export function getCategoryCapabilities(category:string|null):CategoryCapabilities {const config=category?categoryDefinitions[category]:undefined;return {category,capabilities:[...coreCapabilities,...(config?.extra||[])],fields:config?.fields||fields("Serviço;Escopo:textarea;Entrega:date")};}
export function hasCapability(config:CategoryCapabilities,capability:Capability){return config.capabilities.includes(capability);}
