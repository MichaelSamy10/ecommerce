/** Why an order is cancelled (J-13, J-20). Saved on the order as its code; the words are in messages. */
export const CUSTOMER_CANCEL_REASONS = ["changed_mind", "wrong_details", "too_slow", "found_better", "other"] as const;
/** Reasons the store can give (J-20). */
export const STORE_CANCEL_REASONS = ["unreachable", "refused", "out_of_stock", "other"] as const;
export type CustomerCancelReason = (typeof CUSTOMER_CANCEL_REASONS)[number];
export const isCustomerCancelReason = (v: unknown): v is CustomerCancelReason => CUSTOMER_CANCEL_REASONS.includes(v as CustomerCancelReason);
