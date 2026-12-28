# Relatório de governança de IA (Modelo 7): implementação da especificação v1.0

Versão de teste v022.1 (o Modelo 7 entra ao lado dos Modelos 1 a 6, que continuam disponíveis para comparação). Nada foi publicado em produção.

## 1. Mapa da implementação (IMP-01)

| Camada lógica (TEC-01) | Módulo | Observação |
| --- | --- | --- |
| Dados do plano (PlanInput, GER-01/02) | `app/src/percurso/m7/deEstado.ts` | Lê o caso da ferramenta (orcamentoV16 → calcularTime) e os campos complementares em `caso.rel7`. Nenhum valor ausente é completado. |
| Contrato de dados (4.2) | `app/src/percurso/m7/tipos.ts` | Nomes da especificação. Dinheiro em centavos inteiros; dedicação, percentuais e coberturas em pontos-base. |
| Cadastro editorial (2.4/2.5) | `app/src/percurso/m7/catalogo.ts` (`catalogo-m7-1.0`) | Conteúdo específico só para Proteção de dados pessoais e privacidade. As outras opções ficam com “Entregas a definir”. |
| Validação, cálculo, perfil temporal, continuidade, sensibilidade, situação (GER-03 a GER-06) | `app/src/percurso/m7/motor.ts` (`motor-m7-1.0`) | Determinístico; BigInt nos produtos; maiores restos nas divisões. |
| ReportModel e textos (GER-06) | `app/src/percurso/m7/modelo.ts` (`conteudo-m7-1.0`) | Um documento neutro (seções e blocos) que a tela e o PDF desenham igual. |
| Tela do relatório | `app/src/screens/Relatorio7.tsx`, `relatorio7.css` | Rota `#/plano/relatorio-v7`. |
| Etapas de preenchimento (FL-01 a FL-08) | `app/src/screens/Planejamento7.tsx`, `planejamento7.css` | Rota `#/m7/<etapa>[/<opção>[/<seção de volta>]]`. |
| PDF (EXP-01 a EXP-04) | `app/src/screens/relatorio7Pdf.ts` | jsPDF + autotable, com texto pesquisável, marcadores, cabeçalhos de tabela repetidos e as fontes embutidas da ferramenta para ar/zh/bm. |
| JSON (EXP-05, DAT-03) | `Relatorio7.tsx` (`jsonM7`, `lerJsonM7`) | O arquivo leva o PlanInput congelado e o caso completo. |
| Persistência (DAT-01) | `app/src/store/persistencia.ts` (`ouvirSalvamento`) | A tela mostra se o salvamento no navegador funcionou. |

## 2. Etapas (FL)

As etapas 1 a 3 continuam nas telas da ferramenta (local e país, prioridades, desafios, categorias e opções). O mesmo vale para os percentuais dos custos adicionais. A tela do Modelo 7 mostra as 8 etapas com nomes fixos e o número de pendências de cada uma, e leva às telas existentes quando é o caso. Campos novos:

- **Contexto (FL-01):** nome do plano, nível administrativo, abrangência, área atendida, responsável (área ou função), início opcional (mês/ano) e horizonte. O horizonte grava o mesmo campo `govOrcamento.duracao` da ferramenta.
- **Entregas e dimensionamento (FL-04):** entregas sugeridas (propostas, editáveis, confirmáveis, retiráveis e recuperáveis), entregas novas, dedicação e mês de início por papel, e compras e serviços. Cada compra tem quantidade, unidade, preço (vazio = pendente; zero com justificativa), moeda de origem, periodicidade, meses, classe, parcela coberta e se continua depois do plano.
- **Execução (FL-05):** forma de execução e, por entrega, área que executa, área que aceita, meses, critério, evidência e dependências. Também ficam aqui a situação das dependências, os riscos (mitigação, prazo, responsável), os indicadores (inicial, alvo, prazo, fonte, responsável) e a frequência das revisões.
- **Custos adicionais e recursos (FL-06):** parcela coberta por adicional e por papel, papéis que continuam depois do plano, meses e confirmação da continuidade, e confirmação dos percentuais e da rota.
- **Revisão (FL-07):** três dimensões separadas (cobertura dos custos, premissas e definição operacional), pendências ordenadas e premissas usadas. Aqui ficam também a confirmação das premissas, a conversão de valores quando a moeda muda (FL-12), o pedido de decisão e o registro de aprovação (REV-01).
- **Confirmações (FL-10):** guardam uma assinatura das premissas. Se a equipe, os meses ou os percentuais mudam, a confirmação deixa de valer sozinha, e só ela.

## 3. Diferenças em relação à especificação e à metodologia

1. **Metodologia (CAL-01): sem mudança de base econômica.**
   - **Arredondamento:** o motor do Modelo 7 arredonda por linha e reparte por mês. A ferramenta arredondava por fase. A diferença no total do caso de referência fica em poucos centavos e é verificada no teste.
   - **Classe dos adicionais:** segue a proporção da base, como na ferramenta.
   - **Taxa administrativa:** a base é “diretos + viagens” (regra da ferramenta). Na massa sintética, como manda a seção 4.9, a base é “trabalho + viagens”.
2. **Opções sem equipe por papel** (desafio 2, formação 3.2): entram com o valor que a ferramenta já calcula, por classe, distribuído de modo uniforme no horizonte. A distribuição aparece como hipótese editável (TMP-02).
3. **Valores informados fora da moeda do plano (FL-12):**
   - **Compras:** guardam a própria moeda e são convertidas pelo câmbio da tabela. Sem câmbio, ficam pendentes (VAL-10).
   - **Custos mensais dos papéis:** são editados na tela da opção e não têm moeda própria. A moeda deles é registrada quando as premissas são confirmadas. Se a moeda do plano muda, a revisão pede para converter ou confirmar.
4. **Início dos papéis e das entregas:** os papéis começam no mês 1 por padrão, como no motor da ferramenta, e a pessoa pode mudar isso. As entregas sugeridas trazem meses sugeridos, marcados como sugestão até a pessoa informar os meses.
5. **Fontes do PDF:** os subconjuntos de fonte de árabe e chinês cobrem os caracteres dos dicionários. Nomes próprios fora dos dicionários (por exemplo, nomes de países em chinês) podem perder caracteres. A limitação já existia nos PDFs anteriores.
6. **VAL-08** (alcance por fases) não se aplica à governança e não foi acionado.

## 4. Resultado dos casos de aceite

Testes automáticos:

- `tests/unit/m7-motor.test.ts`: 19 testes.
- `tests/unit/m7-relatorio.test.ts`: 10 testes.
- Roteiro de navegador `tests/e2e/m7-aceite.cjs` (precisa do build servido em 127.0.0.1:4931).

| Casos | Como foi verificado | Resultado |
| --- | --- | --- |
| CA-11 a CA-15, CA-22 a CA-26 | massa sintética (`tests/fixtures/m7/massa-sintetica.json`) | Todos os valores esperados da seção 4.9 conferem ao centavo. |
| CA-16 a CA-21 | testes unitários | Passam. |
| CA-01, CA-02, CA-05, CA-08, CA-09, CA-10 | testes unitários e roteiro de navegador | Passam. |
| CA-03, CA-04 | roteiro de navegador | O estado persiste ao recarregar. “Revisar dados” abre a etapa e volta à seção com foco no título. |
| CA-06, CA-07 | referências nacionais rotuladas; FL-12 na revisão | Passam. |
| CA-27 a CA-33, CA-38 | testes do modelo e PDFs | Mesmo total nas três camadas e nos PDFs; síntese em 2 páginas; exportação por camada sem capa. |
| CA-34, CA-40 | exportar → importar em outro navegador; caso antigo sem `rel7` | O cenário importado fica congelado, com aviso e botão para atualizar. Caso antigo abre com tudo pendente. |
| CA-35 a CA-37 | 1100 e 390 px, teclado | Sem rolagem horizontal da página; tabelas com rolagem própria; foco visível. A ampliação a 200% foi conferida só manualmente. |
| CA-39 | falha de salvamento ou de PDF | Mensagens implementadas (salvamento e geração do PDF), mas não simuladas em teste automático. |

## 5. Como executar

```
cd app
node scripts/i18n.mjs
npx vitest run tests/unit/m7-motor.test.ts tests/unit/m7-relatorio.test.ts
VITE_CANAL=revisao VITE_TESTE=v022.1 npx vite build --outDir ../b1 && (cd ../b1 && python3 -m http.server 4931) &
node tests/e2e/m7-aceite.cjs
```

## 6. Roteiro manual de reavaliação (5.9)

1. Abra o caso `tests/fixtures/m7/protecao-dados.json` e vá a `#/plano/relatorio-v7`. Confira que a situação é “Calculado com pendências” e que a síntese pede “Validar escopo e premissas…”.
2. Siga as etapas em `#/m7/contexto` até a revisão; a situação deve virar “Completo para revisão”.
3. Leia só a síntese e depois a ficha da opção. Siga uma linha da memória de cálculo (L1 a L6) até a fonte e confira a reconciliação.
4. Baixe os quatro PDFs e o JSON. Importe o JSON em outro navegador.
5. Repita na largura de 390 px.
