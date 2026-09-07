import {
  novoJogo,
  aplicarDecisao,
  cartaAtual,
  type EstadoJogo,
  type Carta,
  type Escolha,
} from './jogoReducer.js';

const EMOJI_POR_TIPO: Record<Carta['tipo'], string> = {
  monstro: '👹',
  pocao: '🧪',
  equipamento: '🗡️',
  armadilha: '🕳️',
};

const RECUSAR_POR_TIPO: Record<Carta['tipo'], string> = {
  monstro: 'Fugir',
  pocao: 'Ignorar',
  equipamento: 'Vender (+5 ouro)',
  armadilha: 'Desviar',
};

const ENFRENTAR_POR_TIPO: Record<Carta['tipo'], string> = {
  monstro: 'Enfrentar',
  pocao: 'Beber',
  equipamento: 'Equipar',
  armadilha: 'Atravessar',
};

function descricaoCarta(carta: Carta): string {
  switch (carta.tipo) {
    case 'monstro':
      return `Dano ${carta.dano} · Recompensa ${carta.recompensaOuro} de ouro`;
    case 'pocao':
      return carta.cura >= 0 ? `Cura ${carta.cura} de vida` : `Causa ${-carta.cura} de dano (má sorte)`;
    case 'equipamento': {
      const partes: string[] = [];
      if (carta.bonusAtaque) partes.push(`${carta.bonusAtaque >= 0 ? '+' : ''}${carta.bonusAtaque} ataque`);
      if (carta.bonusDefesa) partes.push(`${carta.bonusDefesa >= 0 ? '+' : ''}${carta.bonusDefesa} defesa`);
      return partes.join(' · ');
    }
    case 'armadilha':
      return `Dano ${carta.dano} · Recompensa ${carta.recompensaOuro} de ouro se atravessar`;
  }
}

class Jogo {
  private estado: EstadoJogo;
  private arrastando = false;
  private inicioX = 0;
  private deslocamentoX = 0;

  private readonly elCarta: HTMLElement;
  private readonly elVida: HTMLElement;
  private readonly elOuro: HTMLElement;
  private readonly elAtaque: HTMLElement;
  private readonly elDefesa: HTMLElement;
  private readonly elTelaFim: HTMLElement;
  private readonly elFimTitulo: HTMLElement;
  private readonly elFimResumo: HTMLElement;
  private readonly elBotaoRecusar: HTMLElement;
  private readonly elBotaoEnfrentar: HTMLElement;

  constructor() {
    this.estado = novoJogo(Date.now());

    this.elCarta = obrigatorio('carta');
    this.elVida = obrigatorio('vida');
    this.elOuro = obrigatorio('ouro');
    this.elAtaque = obrigatorio('ataque');
    this.elDefesa = obrigatorio('defesa');
    this.elTelaFim = obrigatorio('tela-fim');
    this.elFimTitulo = obrigatorio('fim-titulo');
    this.elFimResumo = obrigatorio('fim-resumo');
    this.elBotaoRecusar = obrigatorio('botao-recusar');
    this.elBotaoEnfrentar = obrigatorio('botao-enfrentar');

    this.ligarEventos();
    this.renderizar();
  }

  private ligarEventos(): void {
    this.elCarta.addEventListener('pointerdown', (evento) => this.iniciarArrasto(evento));
    window.addEventListener('pointermove', (evento) => this.moverArrasto(evento));
    window.addEventListener('pointerup', () => this.soltarArrasto());

    window.addEventListener('keydown', (evento) => {
      if (this.estado.fase !== 'jogando') return;
      if (evento.key === 'ArrowLeft') this.decidir('recusar');
      if (evento.key === 'ArrowRight') this.decidir('enfrentar');
    });

    this.elBotaoRecusar.addEventListener('click', () => this.decidir('recusar'));
    this.elBotaoEnfrentar.addEventListener('click', () => this.decidir('enfrentar'));

    document.getElementById('btn-reiniciar')?.addEventListener('click', () => {
      this.estado = novoJogo(Date.now());
      this.elTelaFim.hidden = true;
      this.renderizar();
    });
  }

  private iniciarArrasto(evento: PointerEvent): void {
    if (this.estado.fase !== 'jogando') return;
    this.arrastando = true;
    this.inicioX = evento.clientX;
    this.elCarta.setPointerCapture(evento.pointerId);
    this.elCarta.classList.add('arrastando');
  }

  private moverArrasto(evento: PointerEvent): void {
    if (!this.arrastando) return;
    this.deslocamentoX = evento.clientX - this.inicioX;
    const rotacao = this.deslocamentoX / 12;
    this.elCarta.style.transform = `translateX(${this.deslocamentoX}px) rotate(${rotacao}deg)`;
  }

  private soltarArrasto(): void {
    if (!this.arrastando) return;
    this.arrastando = false;
    this.elCarta.classList.remove('arrastando');

    const LIMIAR = 90;
    if (this.deslocamentoX > LIMIAR) {
      this.decidir('enfrentar');
    } else if (this.deslocamentoX < -LIMIAR) {
      this.decidir('recusar');
    } else {
      this.elCarta.style.transform = '';
    }
    this.deslocamentoX = 0;
  }

  private decidir(escolha: Escolha): void {
    if (this.estado.fase !== 'jogando') return;

    const classeSaida = escolha === 'enfrentar' ? 'sair-direita' : 'sair-esquerda';
    this.elCarta.classList.add(classeSaida);

    window.setTimeout(() => {
      this.estado = aplicarDecisao(this.estado, escolha);
      this.elCarta.classList.remove(classeSaida);
      this.elCarta.style.transform = '';
      this.renderizar();
    }, 220);
  }

  private renderizar(): void {
    this.elVida.textContent = String(this.estado.vida);
    this.elOuro.textContent = String(this.estado.ouro);
    this.elAtaque.textContent = String(this.estado.ataque);
    this.elDefesa.textContent = String(this.estado.defesa);

    const carta = cartaAtual(this.estado);
    if (carta) {
      this.elCarta.innerHTML = `
        <div class="carta-emoji">${EMOJI_POR_TIPO[carta.tipo]}</div>
        <div class="carta-nome">${escapar(carta.nome)}</div>
        <div class="carta-descricao">${escapar(descricaoCarta(carta))}</div>
      `;
      this.elBotaoRecusar.textContent = `← ${RECUSAR_POR_TIPO[carta.tipo]}`;
      this.elBotaoEnfrentar.textContent = `${ENFRENTAR_POR_TIPO[carta.tipo]} →`;
    }

    if (this.estado.fase !== 'jogando') {
      this.elFimTitulo.textContent = this.estado.fase === 'vitoria' ? 'Você sobreviveu à masmorra!' : 'Você caiu na masmorra.';
      this.elFimResumo.textContent = `Ouro coletado: ${this.estado.ouro} · Cartas enfrentadas: ${this.estado.cartasJogadas}`;
      this.elTelaFim.hidden = false;
    }
  }
}

function obrigatorio(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Elemento #${id} não encontrado no HTML.`);
  }
  return el;
}

function escapar(texto: string): string {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

new Jogo();
