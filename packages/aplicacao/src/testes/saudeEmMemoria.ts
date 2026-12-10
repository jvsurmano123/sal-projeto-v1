import {
  FUSO_UTC,
  PADRAO_DA_SAUDE_INICIAL,
  paraDiaDaFazenda,
  sucesso,
  type AlertaAbertoParaSaude,
  type DiaDaFazenda,
  type Instante,
  type SaudeDoCliente,
} from '@central/dominio';
import type { DependenciasDoMotorDeDerivados, FontesDaSaude, SaudeGravada } from '../derivados/portas.ts';
import type { DadosDoMotorEmMemoria } from './motorDeDerivadosEmMemoria.ts';

export class SaudeEmMemoria {
  saude: SaudeDoCliente | null = null;
  assinatura: string | null = null;
  private readonly conteudo: () => DadosDoMotorEmMemoria;
  private readonly abertos: () => ReadonlyArray<AlertaAbertoParaSaude>;

  constructor(conteudo: () => DadosDoMotorEmMemoria, abertos: () => ReadonlyArray<AlertaAbertoParaSaude>) {
    this.conteudo = conteudo;
    this.abertos = abertos;
  }

  portas(): DependenciasDoMotorDeDerivados['saude'] {
    return { fonte: this.fonte(), registro: this.registro() };
  }

  private dia(instante: Instante | null): DiaDaFazenda | null {
    if (instante === null) return null;
    return paraDiaDaFazenda(instante, this.conteudo().fazenda?.fuso ?? FUSO_UTC);
  }

  private fontes(): FontesDaSaude {
    const conteudo = this.conteudo();
    const primeiro = conteudo.primeiroLancamentoEm ?? conteudo.ultimoLancamentoEm;
    return {
      primeiroLancamentoEm: this.dia(primeiro),
      alertasAbertos: this.abertos(),
      acoesAbertas: conteudo.acoes.filter((acao) => acao.situacao === 'aberta').map((acao) => ({ prazo: acao.prazo })),
      indicadores: conteudo.indicadores ?? [],
      notaDoNps: conteudo.notaDoNps ?? null,
    };
  }

  private fonte(): DependenciasDoMotorDeDerivados['saude']['fonte'] {
    return {
      lerPadrao: () => Promise.resolve(sucesso(this.conteudo().padraoDaSaude ?? PADRAO_DA_SAUDE_INICIAL)),
      lerFontes: () => Promise.resolve(sucesso(this.fontes())),
    };
  }

  private registro(): DependenciasDoMotorDeDerivados['saude']['registro'] {
    return {
      lerAssinatura: () => Promise.resolve(sucesso(this.assinatura)),
      gravar: (saude) => this.gravar(saude),
    };
  }

  private gravar(saude: SaudeGravada) {
    this.saude = {
      situacao: saude.situacao,
      nota: saude.nota,
      notaSemSatisfacao: saude.notaSemSatisfacao,
      faixa: saude.faixa,
      faixaSemSatisfacao: saude.faixaSemSatisfacao,
      areas: saude.areas,
      componentes: saude.componentes,
      regraVersao: saude.regraVersao,
    };
    this.assinatura = saude.assinatura;
    return Promise.resolve(sucesso(1));
  }
}
