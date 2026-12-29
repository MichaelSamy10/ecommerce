import { z } from "zod";
import { checkFields, deliverySchema, westernDigits } from "./checkout";

/** Track order (S-12): the number as written in the email, with or without "#", and the order's mobile. */
const trackSchema = z.object({
  number: z
    .string()
    .transform((v) => westernDigits(v).replace(/[\s#]/g, ""))
    .pipe(z.string().min(1, "required").regex(/^\d{1,9}$/, "orderNumber")),
  mobile: deliverySchema.shape.mobile,
});
export type TrackField = keyof z.infer<typeof trackSchema>;
export const checkTrack = (input: Record<string, unknown>) => checkFields<z.infer<typeof trackSchema>>(trackSchema, input);
