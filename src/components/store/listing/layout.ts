/** Layout classes shared by the listing pages and their loading skeleton, so they line up. */

/**
 * Header of a listing. Mobile: two rows, title … count, then Filter | Sort (as designed).
 * Desktop: one row, title … count, Sort; the row wrappers dissolve (display: contents).
 */
export const toolbar = "flex flex-col pb-3 pt-1.5 lg:flex-row lg:items-center lg:gap-6 lg:pb-6 lg:pt-2";
export const toolbarTitleRow = "flex items-baseline justify-between gap-4 lg:contents";
export const toolbarControlsRow = "mt-3 grid grid-cols-2 gap-2.5 lg:contents";

/** Desktop: filter sidebar at the start, results beside it. */
export const columns = "lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10";

export const productGrid =
  "m-0 grid list-none grid-cols-2 gap-x-3 gap-y-5 p-0 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-8";
