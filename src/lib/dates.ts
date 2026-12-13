import { settingsStore } from '@/state/settings';

export const monthName = (month: number, language = settingsStore.get().language): string =>
  month >= 1 && month <= 12
    ? new Intl.DateTimeFormat(language, { month: 'short', timeZone: 'UTC' }).format(
        new Date(Date.UTC(2020, month - 1, 1)),
      )
    : '';

export const MONTHS: readonly string[] = Array.from({ length: 12 }, (_, i) =>
  monthName(i + 1, 'en'),
);

export const monthYear = (
  { year, month }: { year: number; month: number },
  language = settingsStore.get().language,
): string => `${monthName(month, language)} ${year}`;
