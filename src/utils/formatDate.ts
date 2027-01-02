const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;

const toBeijingDate = (date: Date) => new Date(date.getTime() + BEIJING_OFFSET_MS);

const pad2 = (n: number) => String(n).padStart(2, '0');

export const getDateYear = (date: Date): number => toBeijingDate(date).getUTCFullYear();

export const formatDate = (date: Date | undefined) => {
  if (!date) return "";
  const bj = toBeijingDate(date);
  const year = bj.getUTCFullYear();
  const month = pad2(bj.getUTCMonth() + 1);
  const day = pad2(bj.getUTCDate());
  const hour = pad2(bj.getUTCHours());
  const minute = pad2(bj.getUTCMinutes());
  return `${year}-${month}-${day} ${hour}:${minute}`;
};

export const formatArchiveDate = (date: Date | undefined) => {
  if (!date) return "";
  const bj = toBeijingDate(date);
  const month = pad2(bj.getUTCMonth() + 1);
  const day = pad2(bj.getUTCDate());
  const hour = pad2(bj.getUTCHours());
  const minute = pad2(bj.getUTCMinutes());
  return `${month}-${day} ${hour}:${minute}`;
};