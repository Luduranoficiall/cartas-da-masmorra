import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  criarEstadoInicial,
  aplicarDecisao,
  embaralhar,
  criarBaralhoBase,
  novoJogo,
  cartaAtual,
  VIDA_INICIAL,
  VENDA_EQUIPAMENTO_DESCARTADO,
  type Carta,
  type EstadoJogo,
} from './jogoReducer.ts';

function estadoCom(carta: Carta, sobra: Partial<EstadoJogo> = {}): EstadoJogo {
  return { ...criarEstadoInicial([carta]), ...sobra };
}

test('monstro: recusar (fugir) não causa dano nem dá ouro', () => {
  const monstro: Carta = { tipo: 'monstro', id: 'm1', nome: 'Teste', dano: 10, recompensaOuro: 5 };
  const depois = aplicarDecisao(estadoCom(monstro), 'recusar');

  assert.equal(depois.vida, VIDA_INICIAL);
  assert.equal(depois.ouro, 0);
});

test('monstro: enfrentar causa dano e dá ouro se sobreviver', () => {
  const monstro: Carta = { tipo: 'monstro', id: 'm1', nome: 'Teste', dano: 10, recompensaOuro: 5 };
  const depois = aplicarDecisao(estadoCom(monstro), 'enfrentar');

  assert.equal(depois.vida, VIDA_INICIAL - 10);
  assert.equal(depois.ouro, 5);
});

test('monstro: ataque do jogador reduz o dano recebido, sem passar de zero', () => {
  const monstro: Carta = { tipo: 'monstro', id: 'm1', nome: 'Teste', dano: 10, recompensaOuro: 5 };
  const depois = aplicarDecisao(estadoCom(monstro, { ataque: 999 }), 'enfrentar');

  assert.equal(depois.vida, VIDA_INICIAL);
});

test('monstro: se o dano derrota o jogador, não ganha ouro (morreu na luta)', () => {
  const monstro: Carta = { tipo: 'monstro', id: 'm1', nome: 'Fatal', dano: 200, recompensaOuro: 999 };
  const depois = aplicarDecisao(estadoCom(monstro), 'enfrentar');

  assert.equal(depois.vida, 0);
  assert.equal(depois.ouro, 0);
  assert.equal(depois.fase, 'derrota');
});

test('poção: enfrentar (usar) cura, respeitando o teto da vida máxima', () => {
  const pocao: Carta = { tipo: 'pocao', id: 'p1', nome: 'Cura', cura: 50 };
  const depois = aplicarDecisao(estadoCom(pocao, { vida: 80 }), 'enfrentar');

  assert.equal(depois.vida, VIDA_INICIAL); // 80 + 50 estouraria, fica no teto
});

test('poção: recusar não altera a vida, mesmo sendo uma poção boa', () => {
  const pocao: Carta = { tipo: 'pocao', id: 'p1', nome: 'Cura', cura: 50 };
  const depois = aplicarDecisao(estadoCom(pocao, { vida: 40 }), 'recusar');

  assert.equal(depois.vida, 40);
});

test('poção estragada: usar pode causar dano (cura negativa)', () => {
  const pocaoRuim: Carta = { tipo: 'pocao', id: 'p2', nome: 'Estragada', cura: -30 };
  const depois = aplicarDecisao(estadoCom(pocaoRuim), 'enfrentar');

  assert.equal(depois.vida, VIDA_INICIAL - 30);
});

test('equipamento: enfrentar (equipar) soma os bônus de ataque e defesa', () => {
  const item: Carta = { tipo: 'equipamento', id: 'e1', nome: 'Espada', bonusAtaque: 8, bonusDefesa: 2 };
  const depois = aplicarDecisao(estadoCom(item), 'enfrentar');

  assert.equal(depois.ataque, 8);
  assert.equal(depois.defesa, 2);
});

test('equipamento: recusar (descartar/vender) dá ouro fixo em vez de equipar', () => {
  const item: Carta = { tipo: 'equipamento', id: 'e1', nome: 'Espada', bonusAtaque: 8, bonusDefesa: 2 };
  const depois = aplicarDecisao(estadoCom(item), 'recusar');

  assert.equal(depois.ataque, 0);
  assert.equal(depois.ouro, VENDA_EQUIPAMENTO_DESCARTADO);
});

test('armadilha: desviar (recusar) não causa dano nem dá ouro', () => {
  const armadilha: Carta = { tipo: 'armadilha', id: 'a1', nome: 'Poço', dano: 20, recompensaOuro: 10 };
  const depois = aplicarDecisao(estadoCom(armadilha), 'recusar');

  assert.equal(depois.vida, VIDA_INICIAL);
  assert.equal(depois.ouro, 0);
});

test('armadilha: atravessar causa dano reduzido pela defesa e dá ouro se sobreviver', () => {
  const armadilha: Carta = { tipo: 'armadilha', id: 'a1', nome: 'Poço', dano: 20, recompensaOuro: 10 };
  const depois = aplicarDecisao(estadoCom(armadilha, { defesa: 5 }), 'enfrentar');

  assert.equal(depois.vida, VIDA_INICIAL - 15);
  assert.equal(depois.ouro, 10);
});

test('baralho esgotado com vida > 0 encerra o jogo em vitória', () => {
  const pocao: Carta = { tipo: 'pocao', id: 'p1', nome: 'Última', cura: 0 };
  const depois = aplicarDecisao(estadoCom(pocao), 'recusar');

  assert.equal(depois.fase, 'vitoria');
  assert.equal(depois.baralho.length, 0);
});

test('decisão depois do jogo acabado (vitória/derrota) é ignorada', () => {
  const pocao: Carta = { tipo: 'pocao', id: 'p1', nome: 'Última', cura: 0 };
  const acabado = { ...estadoCom(pocao), fase: 'derrota' as const };

  const depois = aplicarDecisao(acabado, 'enfrentar');

  assert.deepEqual(depois, acabado);
});

test('cartaAtual devolve a primeira carta do baralho, e undefined se vazio', () => {
  const pocao: Carta = { tipo: 'pocao', id: 'p1', nome: 'X', cura: 0 };
  assert.equal(cartaAtual(estadoCom(pocao))?.id, 'p1');
  assert.equal(cartaAtual(criarEstadoInicial([])), undefined);
});

test('embaralhar com a mesma semente produz sempre a mesma ordem', () => {
  const baralho = criarBaralhoBase();
  const primeiro = embaralhar(baralho, 42);
  const segundo = embaralhar(baralho, 42);

  assert.deepEqual(primeiro.map((c) => c.id), segundo.map((c) => c.id));
});

test('embaralhar com sementes diferentes tende a produzir ordens diferentes', () => {
  const baralho = criarBaralhoBase();
  const a = embaralhar(baralho, 1);
  const b = embaralhar(baralho, 2);

  assert.notDeepEqual(a.map((c) => c.id), b.map((c) => c.id));
});

test('embaralhar não muta o array original', () => {
  const baralho = criarBaralhoBase();
  const idsAntes = baralho.map((c) => c.id);

  embaralhar(baralho, 7);

  assert.deepEqual(baralho.map((c) => c.id), idsAntes);
});

test('novoJogo com a mesma semente é totalmente reproduzível', () => {
  const jogo1 = novoJogo(123);
  const jogo2 = novoJogo(123);

  assert.deepEqual(jogo1.baralho.map((c) => c.id), jogo2.baralho.map((c) => c.id));
  assert.equal(jogo1.vida, VIDA_INICIAL);
  assert.equal(jogo1.fase, 'jogando');
});

test('jogar o baralho inteiro sempre termina em vitória ou derrota, nunca trava', () => {
  let estado = novoJogo(999);
  let voltas = 0;
  while (estado.fase === 'jogando' && voltas < 100) {
    estado = aplicarDecisao(estado, voltas % 2 === 0 ? 'enfrentar' : 'recusar');
    voltas++;
  }

  assert.notEqual(estado.fase, 'jogando');
  assert.ok(voltas <= criarBaralhoBase().length);
});
