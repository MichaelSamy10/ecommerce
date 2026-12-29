/** Why an order is cancelled (J-13, J-20). Saved on the order as its code; the words are in messages. */
export const CUSTOMER_CANCEL_REASONS = ["changed_mind", "wrong_details", "too_slow", "found_better", "other"] as const;
export type CustomerCancelReason = (typeof CUSTOMER_CANCEL_REASONS)[number];
export const isCustomerCancelReason = (v: unknown): v is CustomerCancelReason => CUSTOMER_CANCEL_REASONS.includes(v as CustomerCancelReason);
