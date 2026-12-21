/**
 * Fechas de Brasil. El servidor corre en UTC: si se usa su medianoche, el día se corta a las 21 h,
 * en plena cena. Brasil no tiene horario de verano desde 2019, así que el corrimiento es fijo.
 */
const OFFSET_H = 3;
/** un turno de noche termina de madrugada: para la caja, el día va de las 5 h a las 5 h del día siguiente */
export const BUSINESS_DAY_START_H = 5;

/** "2026-12-21" en Brasil */
export const brDay = (d: Date | number | string = Date.now()) => new Date(new Date(d).getTime() - OFFSET_H * 3_600_000).toISOString().slice(0, 10);
/** medianoche de Brasil de ese día, en ISO */
export const brDayStart = (day: string) => new Date(`${day}T${String(OFFSET_H).padStart(2, "0")}:00:00.000Z`).toISOString();
/** día de caja de un momento */
export const businessDay = (d: Date | number | string = Date.now()) => brDay(new Date(d).getTime() - BUSINESS_DAY_START_H * 3_600_000);
/** desde y hasta (sin incluir) de un día de caja */
export function businessRange(day: string): { from: string; to: string } {
  const from = new Date(brDayStart(day)).getTime() + BUSINESS_DAY_START_H * 3_600_000;
  return { from: new Date(from).toISOString(), to: new Date(from + 86_400_000).toISOString() };
}
export const addDays = (day: string, n: number) => new Date(new Date(`${day}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
export const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(`${s}T12:00:00Z`).getTime());
