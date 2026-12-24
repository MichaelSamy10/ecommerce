/** Layout classes shared by the category page and its loading skeleton, so they line up. */

/** Mobile: 2 columns (title | count, Filter | Sort). Desktop: one row (title … count, Sort). */
export const toolbar = "grid grid-cols-2 items-center gap-x-2.5 pb-3 pt-1.5 lg:flex lg:gap-6 lg:pb-6 lg:pt-2";

/** Desktop: filter sidebar at the start, results beside it. */
export const columns = "lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10";

export const productGrid =
  "m-0 grid list-none grid-cols-2 gap-x-3 gap-y-5 p-0 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-8";
