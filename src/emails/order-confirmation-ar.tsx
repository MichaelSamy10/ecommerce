import OrderConfirmation, { type OrderConfirmationProps } from "./order-confirmation";

/** The Arabic order confirmation, for the email preview only (`npm run email:dev`). */
export default function OrderConfirmationArabic(props: OrderConfirmationProps) {
  return <OrderConfirmation {...props} />;
}

OrderConfirmationArabic.PreviewProps = {
  ...OrderConfirmation.PreviewProps,
  locale: "ar",
  name: "مريم أحمد",
  items: [
    { ...OrderConfirmation.PreviewProps.items[0], name: "فستان كتان بأكمام واسعة", colour: "بيج" },
    { ...OrderConfirmation.PreviewProps.items[1], name: "تيشيرت أطفال قطن", colour: "أصفر" },
  ],
  governorate: "الجيزة",
  addressLines: ["الجيزة، الدقي", "12 شارع التحرير، عمارة 4، الدور 3"],
  orderUrl: "http://localhost:3001/ar/checkout/confirmation?order=preview",
} satisfies OrderConfirmationProps;
