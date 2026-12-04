# Categorias do catálogo

O catálogo tem 21 categorias ativas. A fonte é a tabela `public.provider_categories`, criada em `202610070007_decpro_marketplace.sql` e ampliada em `202610120006_decpro_marketplace_categories.sql`; as fotos de cada categoria estão em `src/components/landing/category-visuals.ts`. A lista abaixo foi lida do banco de teste em 02/12/2026.

| Ordem | ID | Slug público | Nome exibido | Fornecedor de QA |
| --- | --- | --- | --- | --- |
| 10 | `decorator` | `decoradoras` | Decoradoras | `fornecedor-decorator@qa.test` |
| 20 | `photographer` | `fotografos` | Fotógrafos | `fornecedor-photographer@qa.test` |
| 30 | `filmmaker` | `filmmakers` | Filmmakers | `fornecedor-filmmaker@qa.test` |
| 40 | `florist` | `floriculturas` | Floriculturas | `fornecedor-florist@qa.test` |
| 50 | `venue` | `chacaras-saloes` | Chácaras e Salões | `fornecedor-venue@qa.test` |
| 60 | `furniture_rental` | `locacao-mesas-cadeiras` | Locação de Mesas e Cadeiras | `fornecedor-furniture-rental@qa.test` |
| 70 | `car_rental` | `locacao-carros` | Locação de Carros | `fornecedor-car-rental@qa.test` |
| 80 | `cooks` | `cozinheiros` | Cozinheiros | `fornecedor-cooks@qa.test` |
| 90 | `sweets` | `doces-confeitaria` | Doces e Confeitaria | `fornecedor-sweets@qa.test` |
| 100 | `formalwear` | `vestidos-ternos` | Vestidos e Ternos | `fornecedor-formalwear@qa.test` |
| 110 | `makeup` | `maquiagem` | Maquiagem | `fornecedor-makeup@qa.test` |
| 120 | `hairdressers` | `cabeleireiros` | Cabeleireiros | `fornecedor-hairdressers@qa.test` |
| 130 | `buffet` | `buffet` | Buffet | `fornecedor-buffet@qa.test` |
| 140 | `dj` | `dj` | DJ | `fornecedor-dj@qa.test` |
| 150 | `lighting` | `iluminacao` | Iluminação | `fornecedor-lighting@qa.test` |
| 160 | `ceremonial` | `cerimonialista` | Cerimonialista | `fornecedor-ceremonial@qa.test` |
| 170 | `band` | `banda` | Banda | `fornecedor-band@qa.test` |
| 180 | `invitations` | `convites` | Convites | `fornecedor-invitations@qa.test` |
| 190 | `security` | `seguranca` | Segurança | `fornecedor-security@qa.test` |
| 200 | `bartender` | `bartender` | Bartender | `fornecedor-bartender@qa.test` |
| 1000 | `other` | `other` | (sem nome exibido) | `fornecedor-other@qa.test` |

A categoria `other` não tem `display_name` no banco. O agente `qa-cliente-vitrine` deve confirmar como ela aparece na busca.
