/** Identificação do build em execução (definida em vite.config.ts via `define`). */
export const BUILD_APP: string = typeof __APP_BUILD__ !== 'undefined' && __APP_BUILD__ ? __APP_BUILD__ : 'dev';
export const VERSAO_APP: string = typeof __APP_VERSAO__ !== 'undefined' && __APP_VERSAO__ ? __APP_VERSAO__ : 'dev';
