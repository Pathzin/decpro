// The last part of an invitation address: lowercase letters, digits and single hyphens (matches the DB check).
export const reservedSlugs=['admin','sitedoamor','cliente','dashboard','comercial','api','auth','entrar','cadastro','eventos','novo','preview','convite','rsvp','acervo','offline','manifest','robots','sitemap'];
export function slugify(value:string){return value.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80).replace(/-+$/,'');}
export function slugProblem(slug:string){if(slug.length<3)return 'O final do endereço precisa ter pelo menos 3 letras ou números.';if(reservedSlugs.includes(slug))return `“${slug}” é reservado pelo Romam. Escolha outro final para o endereço.`;return null;}
