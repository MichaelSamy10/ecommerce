/**
 * Every store URL in one place (paths without the /ar or /en prefix; the i18n Link adds it).
 * Pages not built yet resolve to the 404 page until their journey lands.
 */
export const routes = {
  home: "/",
  department: (dept: string) => `/c/${dept}`,
  category: (dept: string, sub: string) => `/c/${dept}/${sub}`,
  product: (slug: string) => `/p/${slug}`,
  newIn: "/new",
  bestSellers: "/best-sellers",
  search: "/search",
  cart: "/cart",
  checkout: "/checkout",
  checkoutReview: "/checkout/review",
  orderConfirmation: (token: string) => `/checkout/confirmation?order=${token}`,
  account: "/account",
  addresses: "/account/addresses",
  signIn: "/sign-in",
  signUp: "/sign-up",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  trackOrder: "/track",
  /** one order, opened with its secret: from Track order, My orders, the confirmation page or an email */
  order: (token: string) => `/order?key=${token}`,
  returnItems: (token: string) => `/order/return?key=${token}`,
  orders: "/account/orders",
  returnsPolicy: "/returns-policy",
  privacyPolicy: "/privacy",
} as const;
