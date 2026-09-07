// Lógica pura do jogo: sem DOM, sem I/O, sem Math.random() direto (só via
// gerador com semente, injetado em criarBaralho). Testável sem abrir navegador.

export type Escolha = 'recusar' | 'enfrentar';
export type FaseJogo = 'jogando' | 'vitoria' | 'derrota';

export interface CartaMonstro {
  tipo: 'monstro';
  id: string;
  nome: string;
  dano: number;
  recompensaOuro: number;
}

export interface CartaPocao {
  tipo: 'pocao';
  id: string;
  nome: string;
  cura: number;
}

export interface CartaEquipamento {
  tipo: 'equipamento';
  id: string;
  nome: string;
  bonusAtaque: number;
  bonusDefesa: number;
}

export interface CartaArmadilha {
  tipo: 'armadilha';
  id: string;
  nome: string;
  dano: number;
  recompensaOuro: number;
}

export type Carta = CartaMonstro | CartaPocao | CartaEquipamento | CartaArmadilha;

export interface EstadoJogo {
  vida: number;
  vidaMaxima: number;
  ouro: number;
  ataque: number;
  defesa: number;
  baralho: Carta[];
  fase: FaseJogo;
  cartasJogadas: number;
}

export const VIDA_INICIAL = 100;
export const VENDA_EQUIPAMENTO_DESCARTADO = 5;

export function criarEstadoInicial(baralho: Carta[]): EstadoJogo {
  return {
    vida: VIDA_INICIAL,
    vidaMaxima: VIDA_INICIAL,
    ouro: 0,
    ataque: 0,
    defesa: 0,
    baralho,
    fase: baralho.length > 0 ? 'jogando' : 'vitoria',
    cartasJogadas: 0,
  };
}

export function cartaAtual(estado: EstadoJogo): Carta | undefined {
  return estado.baralho[0];
}

function clamp(valor: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, valor));
}

/**
 * Aplica a decisão do jogador sobre a carta atual e devolve o novo estado.
 * Regra geral: "recusar" é a escolha segura (sem efeito), "enfrentar" é a
 * arriscada (aplica o efeito da carta) — exceto em equipamento, onde
 * "recusar" significa vender o item (ganha ouro fixo) em vez de não fazer
 * nada. Ver README, seção "Regras".
 */
export function aplicarDecisao(estado: EstadoJogo, escolha: Escolha): EstadoJogo {
  if (estado.fase !== 'jogando') {
    return estado;
  }

  const carta = cartaAtual(estado);
  if (!carta) {
    return { ...estado, fase: 'vitoria' };
  }

  let vida = estado.vida;
  let ouro = estado.ouro;
  let ataque = estado.ataque;
  let defesa = estado.defesa;

  switch (carta.tipo) {
    case 'monstro': {
      if (escolha === 'enfrentar') {
        const danoEfetivo = Math.max(0, carta.dano - ataque);
        vida = clamp(vida - danoEfetivo, 0, estado.vidaMaxima);
        if (vida > 0) {
          ouro += carta.recompensaOuro;
        }
      }
      break;
    }
    case 'pocao': {
      if (escolha === 'enfrentar') {
        vida = clamp(vida + carta.cura, 0, estado.vidaMaxima);
      }
      break;
    }
    case 'equipamento': {
      if (escolha === 'enfrentar') {
        ataque += carta.bonusAtaque;
        defesa += carta.bonusDefesa;
      } else {
        ouro += VENDA_EQUIPAMENTO_DESCARTADO;
      }
      break;
    }
    case 'armadilha': {
      if (escolha === 'enfrentar') {
        const danoEfetivo = Math.max(0, carta.dano - defesa);
        vida = clamp(vida - danoEfetivo, 0, estado.vidaMaxima);
        if (vida > 0) {
          ouro += carta.recompensaOuro;
        }
      }
      break;
    }
  }

  const baralho = estado.baralho.slice(1);
  const cartasJogadas = estado.cartasJogadas + 1;

  let fase: FaseJogo = 'jogando';
  if (vida <= 0) {
    fase = 'derrota';
  } else if (baralho.length === 0) {
    fase = 'vitoria';
  }

  return { ...estado, vida, ouro, ataque, defesa, baralho, fase, cartasJogadas };
}

// Gerador determinístico (mulberry32) — mesma semente sempre gera a mesma
// sequência, o que torna o embaralhamento testável.
function criarGerador(semente: number): () => number {
  let estado = semente >>> 0;
  return function mulberry32(): number {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function embaralhar<T>(itens: readonly T[], semente: number): T[] {
  const aleatorio = criarGerador(semente);
  const copia = [...itens];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    const temp = copia[i]!;
    copia[i] = copia[j]!;
    copia[j] = temp;
  }
  return copia;
}

export function criarBaralhoBase(): Carta[] {
  const monstro = (id: string, nome: string, dano: number, recompensaOuro: number): CartaMonstro => ({
    tipo: 'monstro', id, nome, dano, recompensaOuro,
  });
  const pocao = (id: string, nome: string, cura: number): CartaPocao => ({
    tipo: 'pocao', id, nome, cura,
  });
  const equipamento = (id: string, nome: string, bonusAtaque: number, bonusDefesa: number): CartaEquipamento => ({
    tipo: 'equipamento', id, nome, bonusAtaque, bonusDefesa,
  });
  const armadilha = (id: string, nome: string, dano: number, recompensaOuro: number): CartaArmadilha => ({
    tipo: 'armadilha', id, nome, dano, recompensaOuro,
  });

  return [
    monstro('monstro-rato', 'Rato Gigante', 8, 5),
    monstro('monstro-goblin', 'Goblin', 12, 10),
    monstro('monstro-esqueleto', 'Esqueleto', 15, 12),
    monstro('monstro-aranha', 'Aranha Venenosa', 10, 8),
    monstro('monstro-troll', 'Troll da Ponte', 25, 30),
    monstro('monstro-dragao', 'Dragão Jovem', 35, 50),
    pocao('pocao-pequena', 'Poção de Cura Pequena', 15),
    pocao('pocao-grande', 'Poção de Cura Grande', 30),
    pocao('pocao-estragada', 'Elixir Estranho', -10),
    pocao('agua-benta', 'Água Benta', 20),
    equipamento('espada-enferrujada', 'Espada Enferrujada', 3, 0),
    equipamento('escudo-madeira', 'Escudo de Madeira', 0, 3),
    equipamento('espada-elfica', 'Espada Élfica', 8, 0),
    equipamento('armadura-placas', 'Armadura de Placas', 0, 8),
    equipamento('anel-amaldicoado', 'Anel Amaldiçoado', 5, -3),
    armadilha('poco-espinhos', 'Poço de Espinhos', 10, 5),
    armadilha('flechas-ocultas', 'Flechas Ocultas', 15, 8),
    armadilha('bloco-pedra', 'Bloco de Pedra Rolante', 20, 15),
  ];
}

export function novoJogo(semente: number): EstadoJogo {
  const baralho = embaralhar(criarBaralhoBase(), semente);
  return criarEstadoInicial(baralho);
}
