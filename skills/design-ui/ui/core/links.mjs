// Адреса страниц доски. Номера в адресе с единицы.
export const to = {
  task: (t) => `#/t/${t.id}`, brand: (b) => `#/b/${b.id}`,
  shot: (t, s, v) => `#/t/${t.id}/shot/${s + 1}${v === undefined ? '' : `/${v + 1}`}`, letter: (t, n) => `#/t/${t.id}/letter/${n + 1}`,
};
