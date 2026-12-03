// Fictional QA personas. Every e-mail ends in @qa.test; names and companies are invented.
export const PROVIDERS = [
  ['decorator', 'Helena Prado', 'Prado Decor Ateliê', 'Campinas', 'SP', 'Cenografia autoral com flores naturais, tecidos leves e iluminação quente.'],
  ['photographer', 'Rafael Moreira', 'Moreira Fotografia', 'São Paulo', 'SP', 'Fotografia documental de casamentos e aniversários, com luz natural.'],
  ['filmmaker', 'Lívia Tavares', 'Tavares Filmes', 'Curitiba', 'PR', 'Filmes curtos com trilha original e entrega em 30 dias.'],
  ['florist', 'Joana Bastos', 'Floricultura Jardim Bastos', 'Belo Horizonte', 'MG', 'Arranjos de estação, buquês e flores para cerimônia.'],
  ['venue', 'Marcos Ventura', 'Chácara Vale Verde', 'Atibaia', 'SP', 'Chácara com salão para 300 convidados, gramado e capela.'],
  ['furniture_rental', 'Sílvia Rocha', 'Rocha Locações', 'Sorocaba', 'SP', 'Mesas, cadeiras, louças e mobiliário lounge para eventos.'],
  ['car_rental', 'André Lacerda', 'Lacerda Carros Clássicos', 'Ribeirão Preto', 'SP', 'Carros antigos com motorista para noivos e debutantes.'],
  ['cooks', 'Teresa Duarte', 'Cozinha da Teresa', 'Florianópolis', 'SC', 'Menu caseiro autoral, finger food e jantares servidos.'],
  ['sweets', 'Clara Menezes', 'Menezes Doces Finos', 'Santos', 'SP', 'Bolos decorados, bem-casados e mesa de doces finos.'],
  ['formalwear', 'Beatriz Lemos', 'Ateliê Lemos Noivas', 'Goiânia', 'GO', 'Vestidos de noiva sob medida e aluguel de ternos.'],
  ['makeup', 'Paula Siqueira', 'Paula Siqueira Beauty', 'Recife', 'PE', 'Maquiagem para noivas, madrinhas e debutantes, com teste.'],
  ['hairdressers', 'Diego Nunes', 'Studio Nunes Hair', 'Salvador', 'BA', 'Penteados e cuidados com cabelo no dia do evento.'],
  ['buffet', 'Fernanda Araújo', 'Buffet Sabor & Arte', 'Campinas', 'SP', 'Buffet completo com equipe, bebidas e cardápios temáticos.'],
  ['dj', 'Lucas Ferraz', 'DJ Lucas Ferraz', 'São Paulo', 'SP', 'Pista animada, som e iluminação de pista inclusos.'],
  ['lighting', 'Renato Campos', 'Campos Iluminação Cênica', 'Porto Alegre', 'RS', 'Iluminação cênica, varais de lâmpadas e projeções.'],
  ['ceremonial', 'Marina Couto', 'Couto Cerimonial', 'São Paulo', 'SP', 'Cerimonial completo: roteiro, convidados, fornecedores e dia do evento.'],
  ['band', 'Gustavo Reis', 'Banda Estação Sonora', 'Rio de Janeiro', 'RJ', 'Banda ao vivo com repertório de MPB, pop e clássicos.'],
  ['invitations', 'Aline Freitas', 'Papel & Afeto Convites', 'Londrina', 'PR', 'Convites impressos, papelaria e identidade do evento.'],
  ['security', 'Roberto Lima', 'Lima Segurança Eventos', 'Brasília', 'DF', 'Equipe de segurança, recepção e controle de acesso.'],
  ['bartender', 'Caio Mendes', 'Mendes Drinks', 'Belo Horizonte', 'MG', 'Bar de drinks autorais, coquetéis clássicos e sem álcool.'],
  ['other', 'Nina Carvalho', 'Carvalho Experiências', 'Campinas', 'SP', 'Lembrancinhas, cabine de fotos e experiências para convidados.'],
].map(([category, name, company, city, state, description], index) => ({
  category, name, company, city, state, description, index,
  email: `fornecedor-${category.replace(/_/g, '-')}@qa.test`,
  images: 6 + (index % 5), // 6 to 10 portfolio images
  price: 800 + index * 450,
}));

export const CLIENTS = [
  { email: 'cliente1@qa.test', name: 'Mariana Costa', city: 'São Paulo', state: 'SP', budget: 85000, event_type: 'Casamento', guests: 180, days: 150 },
  { email: 'cliente2@qa.test', name: 'Pedro Alves', city: 'Campinas', state: 'SP', budget: 30000, event_type: 'Aniversário', guests: 90, days: 75 },
  { email: 'cliente3@qa.test', name: 'Juliana Ribeiro', city: 'Curitiba', state: 'PR', budget: 22000, event_type: 'Formatura', guests: 120, days: 210 },
];

export const TEAM_MEMBER = { email: 'equipe-cerimonial@qa.test', name: 'Otávio Couto', company: 'ceremonial' };
export const ADMIN = { email: 'admin@qa.test', name: 'Admin QA' };

export const GUESTS = ['Ana Souza', 'Bruno Lima', 'Carla Dias', 'Daniel Rocha', 'Elisa Martins', 'Fábio Gomes', 'Gabriela Pires', 'Henrique Melo'];

export const date = days => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
