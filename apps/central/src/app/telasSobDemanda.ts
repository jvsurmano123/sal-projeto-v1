import { createElement, type ComponentType } from 'react';

type Modulo = Readonly<Record<string, ComponentType>>;
type Registro = Readonly<Record<string, Modulo>>;

export type FragmentoDeTela =
  { readonly lazy: () => Promise<{ readonly Component: ComponentType }> } | { readonly Component: ComponentType };

const MODULOS = import.meta.glob<Modulo>([
  '/src/funcionalidades/**/index.ts',
  '/src/funcionalidades/**/Tela*.tsx',
  '/src/funcionalidades/**/Formulario*.tsx',
  '!/src/funcionalidades/**/componentes/**',
  '!/src/funcionalidades/**/*.test.{ts,tsx}',
  '!/src/funcionalidades/**/*.integracao.test.ts',
]);

let telasJaCarregadas: Registro | undefined;

export function usarTelasJaCarregadas(registro: Registro) {
  telasJaCarregadas = registro;
}

function componente(modulo: Modulo, chave: string, nome: string): ComponentType {
  const tela = modulo[nome];
  if (tela === undefined) throw new Error(`A tela "${nome}" não existe em ${chave}.`);
  return tela;
}

function importarModulo(chave: string) {
  const importar = MODULOS[chave];
  if (importar === undefined) throw new Error(`A tela "${chave}" não está entre os módulos do app.`);
  return importar;
}

export function telaSobDemanda(chave: string, nome: string): FragmentoDeTela {
  const carregado = telasJaCarregadas?.[chave];
  if (carregado !== undefined) return { Component: componente(carregado, chave, nome) };
  const importar = importarModulo(chave);
  return { lazy: async () => ({ Component: componente(await importar(), chave, nome) }) };
}

function comAsProps(tela: ComponentType, props: object): ComponentType {
  return function TelaComAsProps() {
    return createElement(tela, props);
  };
}

export function telaComProps(chave: string, nome: string, props: object): FragmentoDeTela {
  const carregado = telasJaCarregadas?.[chave];
  if (carregado !== undefined) return { Component: comAsProps(componente(carregado, chave, nome), props) };
  const importar = importarModulo(chave);
  return {
    lazy: async () => ({ Component: comAsProps(componente(await importar(), chave, nome), props) }),
  };
}
