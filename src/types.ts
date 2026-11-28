export type Miqaat = {
  name: string;
  hijri_date: string;
  gregorian_date: string;
  type?: { name?: string } | string | null;
  location?: string | { name?: string | null } | null;
  external_link?: string | null;
  local_link?: string | null;
  year?: string | null;
};

export type CalendarDay = {
  gregorianDate: string;
  hijriDate: string;
  hijriFormatted?: string;
  miqaats: Miqaat[];
};

export type ApiEnvelope<T> = { data?: T; [key: string]: unknown };