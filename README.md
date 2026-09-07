# Cartas da Masmorra

Rogue-lite de cartas minimalista, estilo Reigns: a cada carta (monstro, poção, equipamento ou
armadilha), o jogador decide entre a escolha segura e a arriscada, arrastando a carta ou usando
o teclado. Sem download, sem instalar nada: roda direto no navegador, celular ou desktop.

TypeScript puro, sem framework e sem motor de jogo: só `tsc` compilando pra JavaScript de
navegador, DOM nativo e CSS pra toda a "polida" visual (arrasto, rotação, saída animada da carta).

## Índice

- [Como jogar](#como-jogar)
- [Como rodar localmente](#como-rodar-localmente)
- [Regras](#regras)
- [Arquitetura](#arquitetura)
- [Testes](#testes)
- [Estrutura de arquivos](#estrutura-de-arquivos)
- [Deploy](#deploy)
- [O que é MVP de propósito](#o-que-é-mvp-de-propósito)

## Como jogar

- **Celular**: arraste a carta pra esquerda (recusar) ou direita (enfrentar).
- **Desktop**: setas `←`/`→` do teclado, ou clique nos botões abaixo da carta.

O objetivo é sobreviver às 18 cartas da masmorra com o máximo de ouro possível. Perder toda a
vida antes do fim é derrota.

## Como rodar localmente

Requer Node 18+ (usa `node --experimental-strip-types` pra rodar teste sem compilar).

```bash
npm install
npm run build      # compila src/*.ts -> dist/ e copia index.html + styles.css pra lá
cd dist && python3 -m http.server 8080   # ou qualquer servidor estático
```

Abre `http://localhost:8080`. O `dist/` gerado é o pacote inteiro pronto pra qualquer hospedagem
estática (é o que o `vercel.json` do repositório usa como `outputDirectory`).

## Regras

18 cartas fixas, embaralhadas com semente aleatória a cada partida nova. Regra geral: a escolha
da esquerda é a segura (sem efeito), a da direita é a arriscada (aplica o efeito da carta) — com
uma exceção proposital:

| Tipo | Recusar (← / esquerda) | Enfrentar (→ / direita) |
|---|---|---|
| Monstro | Foge, sem dano nem ouro | Recebe dano (reduzido pelo seu ataque); se sobreviver, ganha ouro |
| Poção | Ignora, nada muda | Bebe: cura vida (ou causa dano, se for a poção estragada) |
| Equipamento | **Vende** por ouro fixo | Equipa: soma ataque/defesa permanentemente |
| Armadilha | Desvia, sem dano nem ouro | Atravessa: recebe dano (reduzido pela sua defesa); se sobreviver, ganha ouro |

A vida tem teto (não passa de 100 mesmo curando demais). Zerar a vida a qualquer momento é
derrota imediata. Terminar o baralho com vida > 0 é vitória.

## Arquitetura

```
index.html + styles.css     shell da página, sem framework
  |
  v
src/main.ts                  DOM: renderiza a carta, HUD, arrasto (Pointer Events),
  |                           teclado, botões — nenhuma regra de jogo mora aqui
  v
src/jogoReducer.ts             lógica pura: aplicarDecisao, embaralhar, criarBaralhoBase,
                                novoJogo — sem DOM, sem Math.random() direto na regra de jogo
```

`aplicarDecisao(estado, escolha)` é uma função pura: recebe o estado atual e a escolha, devolve
o novo estado, sem mutar nada. O embaralhamento usa um gerador com semente (mulberry32) em vez de
`Math.random()` cru, então uma partida com a mesma semente é 100% reproduzível — o que também
torna o teste do embaralhamento determinístico, sem "às vezes passa, às vezes não".

O arrasto usa a Pointer Events API (`pointerdown`/`pointermove`/`pointerup`), que já unifica
mouse, toque e caneta num único caminho de código — não precisa de lógica separada pra touch e
pra mouse.

## Testes

```bash
npm run typecheck        # typecheck do código de produção (exclui testes)
npm run typecheck:tests  # typecheck dos arquivos de teste (tsconfig separado)
npm test                 # roda os testes
```

`jogoReducer.test.ts` cobre as 4 combinações tipo×escolha (monstro/poção/equipamento/armadilha
× recusar/enfrentar), o teto da vida máxima, dano reduzido por ataque/defesa até zero, a exceção
do equipamento (recusar dá ouro em vez de nada), fim de jogo por derrota (vida zerada) e por
vitória (baralho esgotado), decisão ignorada depois do jogo já ter acabado, reprodutibilidade do
embaralhamento com a mesma semente, e uma simulação da partida inteira garantindo que ela sempre
termina (nunca trava em loop).

Testado manualmente também com Playwright headless (Chromium): HUD inicial correto, partida
completa via clique nos botões até o fim, tela de resultado com texto preenchido, botão
"Jogar de novo" reiniciando de verdade, arrasto de mouse simulando o toque avançando a carta, e
tecla `←` avançando também. **Bug real encontrado nesse teste**: a tela de fim usava
`display: flex` no CSS, que sobrescrevia o `display: none` do atributo `hidden` do HTML — ela
ficava invisível mas continuava cobrindo a tela inteira e bloqueando clique nos botões embaixo.
Corrigido com uma regra `.tela-fim[hidden] { display: none; }` explícita.

## Estrutura de arquivos

```
index.html              shell da página
styles.css               todo o visual e as animações de arrasto/saída da carta
src/
  jogoReducer.ts          lógica pura do jogo (testável sem navegador)
  jogoReducer.test.ts      suíte de testes
  main.ts                  DOM, input (arrasto/teclado/botão), renderização
```

## Deploy

Site estático puro (HTML/CSS/JS compilado), sem servidor: builda com `npx tsc` e sobe o
resultado (`index.html`, `styles.css`, `dist/`) em qualquer hospedagem estática.

## O que é MVP de propósito

- **18 cartas fixas**: um jogo maior teria mais variedade e talvez progressão de dificuldade por
  "andar" da masmorra. Aqui o escopo é fechado de propósito, pra ficar 100% polido em vez de
  grande e raso.
- **Sem som**: efeito sonoro por decisão ficou fora do escopo pra não depender de asset de áudio
  neste MVP.
- **Sem placar/ranking**: cada partida é isolada, não salva histórico entre sessões.
