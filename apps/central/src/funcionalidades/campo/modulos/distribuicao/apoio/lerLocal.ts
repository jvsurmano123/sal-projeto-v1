export type LocalDoLancamento = {
  readonly latitude: number;
  readonly longitude: number;
  readonly precisaoEmMetros: number;
};

const ESPERA_DO_GPS_EM_MS = 4000;
const IDADE_MAXIMA_DO_GPS_EM_MS = 60_000;

export function lerLocal(): Promise<LocalDoLancamento | null> {
  return new Promise((resolver) => {
    if (!('geolocation' in navigator)) {
      resolver(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        resolver({ latitude: coords.latitude, longitude: coords.longitude, precisaoEmMetros: coords.accuracy });
      },
      () => {
        resolver(null);
      },
      { timeout: ESPERA_DO_GPS_EM_MS, maximumAge: IDADE_MAXIMA_DO_GPS_EM_MS },
    );
  });
}
