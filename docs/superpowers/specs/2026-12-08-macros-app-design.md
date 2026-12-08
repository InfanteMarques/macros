# Macros — app pessoal de registo de macros (design)

Data: 2026-12-08

## Intenção e porquê

Uma app pessoal, estilo MyFitnessPal, para registar refeições e acompanhar macros
com o objetivo de **perder gordura**. Motivos do utilizador:

1. No MyFitnessPal muitos recursos são pagos → aqui **tudo é grátis**, sem anúncios nem planos.
2. Registar refeições demora demasiado → aqui **registar leva segundos**.

Tem de **parecer premium**. A app age como uma **nutricionista + treinador de nível PhD**:
sugere macros e atividade a partir dos dados do utilizador e ajusta-se com o tempo.

## Objetivos

- Registo rápido de refeições por dois caminhos (os hábitos do utilizador: repete refeições + come variado):
  - **Refeições favoritas**: guardar uma refeição e repeti-la com um toque.
  - **Escrita rápida**: escrever `200g frango, 150g arroz, 1 c. sopa azeite` → a app interpreta,
    encontra cada alimento e calcula macros. Tudo editável antes de confirmar.
  - Extra: pesquisa de alimentos, recentes, e scanner de código de barras (Open Food Facts).
- Onboarding: peso, altura, género, idade, nível de atividade → a app calcula calorias e macros.
- Passos diários escritos à mão (vêm da Mi Band; sem integração automática).
- Coach baseado em evidência:
  - BMR por Mifflin-St Jeor; gasto total = BMR × fator base (sedentário/NEAT) + calorias dos passos registados.
  - Défice para perda de ~0,5–0,75 % do peso corporal/semana.
  - Proteína ~2,0 g/kg (limitada por peso razoável se IMC alto: usar peso-alvo/ajustado), gordura ≥ 0,7 g/kg, resto hidratos.
  - Recomendação de atividade: meta de passos diários (progressiva, ex.: +1000/semana até 8–10k) e 3 treinos de força/semana.
  - Registo de peso (pesagens de manhã, várias por semana) → média móvel → **ajuste semanal adaptativo**:
    estima o gasto real a partir da tendência do peso vs. calorias registadas e recalcula a meta.
  - Mínimo seguro de calorias (nunca abaixo de ~1200 kcal mulheres / ~1500 kcal homens, nem abaixo do BMR × 1,0 sem aviso)
    e aviso de que não substitui aconselhamento médico.
  - Explicações curtas do "porquê" de cada número (tom de especialista, linguagem simples).
- Ecrã de hoje com anel de calorias e barras P/H/G; histórico e gráfico de peso.
- Exportar/importar backup (JSON).
- Extras aprovados pelo utilizador para a v1:
  - Copiar refeição ou dia inteiro (ex. "copiar almoço de ontem").
  - Sugestões pela hora: no registo, mostrar primeiro o que o utilizador costuma comer àquela hora/refeição.
  - Receitas em lote: registar a receita inteira (ingredientes) e o nº de doses; depois registar "1 dose".
  - Registo rápido de macros (kcal + P/H/G opcionais) sem alimento.
  - "O que como agora?": dado o que falta (kcal/P/H/G), sugerir alimentos/favoritas que fecham os números, priorizando proteína.
  - Orçamento semanal flexível: meta semanal; o utilizador pode redistribuir calorias entre dias (ex. mais ao sábado), proteína mantém-se diária.
  - Medida da cintura (registo + gráfico); o coach considera peso e cintura juntos.
  - Resumo semanal visual: média kcal/proteína, tendência de peso e cintura, aderência, frase do coach.
- Funciona offline.

## Não-objetivos

- Contas de utilizador, sincronização na cloud, redes sociais.
- Integração automática com Mi Band / Apple Health (impossível sem app nativa).
- IA paga para interpretar texto ou fotos.
- Planos de refeição gerados (pode vir depois).
- Notificações/lembretes (exigiriam servidor de push).

## Anti-objetivos (falharia mesmo que funcionasse)

- Registar uma refeição demorar mais do que no MyFitnessPal.
- Parecer um formulário/app utilitária genérica.
- Qualquer custo recorrente ou anúncio.
- Recomendações perigosas (défices extremos, proteína absurda).

## Restrições

- Utilizador usa **iPhone** (Safari). Instalado como PWA via "Adicionar ao ecrã principal".
  - iOS Safari não tem `BarcodeDetector` → usar biblioteca JS (ex. `@zxing/browser`).
  - PWAs no ecrã principal não são sujeitas ao limite de 7 dias de armazenamento, mas pedir
    `navigator.storage.persist()` e oferecer backup.
- Alojamento gratuito no **GitHub Pages**, repositório `macros` (utilizador tem conta).
- Língua da interface: **português de Portugal**. Unidades métricas.
- Dados só no dispositivo.

## Abordagens consideradas

1. **PWA instalável no GitHub Pages** — escolhida. Única que fica como app no iPhone, offline, custo zero.
2. Página publicada no Claude — link imediato mas abre dentro do claude.ai, armazenamento limitado; só para experimentar.
3. App iOS nativa — descartada: exige Mac e conta de programador paga da Apple (contraria "grátis").
   (App Android nativa com Health Connect também considerada, mas o utilizador usa iPhone.)

## Decidido pelo utilizador

- Objetivo: perder gordura.
- Entradas: peso, altura, género, atividade; passos escritos à mão.
- Registo: favoritas + escrita rápida.
- Abordagem 1, GitHub Pages.

## Decisões minhas (o builder pode afinar)

- Stack: Vite + React + TypeScript, IndexedDB (via `idb` ou Dexie), `vite-plugin-pwa`, gráficos leves em SVG próprios.
- Visual premium: modo escuro por omissão, preto profundo com um acento (ex. verde-lima/esmeralda),
  tipografia Inter/SF, números grandes com tabular-nums, cartões com cantos 20px, micro-animações nos anéis.
  (Sem vibração: o Safari iOS não suporta a Vibration API.) Respeitar safe areas do iPhone.
- Base de alimentos embutida: ~300–400 alimentos comuns em PT (valores por 100 g, de tabelas INSA/USDA),
  com sinónimos e medidas caseiras (colher de sopa, unidade, fatia). Fallback de pesquisa à Open Food Facts quando online.
- Parser de escrita rápida: separa por vírgula/“e”/linha; reconhece quantidade + unidade (g, ml, un, c. sopa, c. chá, fatia, chávena);
  sem quantidade usa porção padrão; correspondência difusa sem acentos; mostra correspondências para confirmar/trocar.
- Refeições do dia: Pequeno-almoço, Almoço, Lanche, Jantar (pré-selecionada pela hora).
- Navegação por separadores em baixo: Hoje · Registar · Progresso · Perfil.
- Idade pedida no onboarding (necessária para o BMR).
- Ajuste adaptativo só após ≥ 14 dias com ≥ 4 pesagens/semana e registo consistente; antes disso usa a estimativa.

## Deixado ao builder

- Lista exata de alimentos e respetivos valores.
- Detalhes do algoritmo de tendência (ex. média móvel exponencial).
- Ícone e splash screen.
