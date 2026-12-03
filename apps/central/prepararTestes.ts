import { configure } from '@testing-library/react';

const ESPERA_MAXIMA_EM_MS = 15_000;

configure({ asyncUtilTimeout: ESPERA_MAXIMA_EM_MS });
