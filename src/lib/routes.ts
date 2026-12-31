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
  /** the admin panel (J-17) */
  admin: {
    home: "/admin",
    signIn: "/admin/sign-in",
    orders: (status?: string) => (status ? `/admin/orders?status=${status}` : "/admin/orders"),
    order: (number: number) => `/admin/orders/${number}`,
    slip: (number: number) => `/admin/orders/${number}/slip`,
    products: "/admin/products",
    newProduct: "/admin/products/new",
    product: (id: number) => `/admin/products/${id}`,
    inventory: "/admin/inventory",
    lowStock: "/admin/inventory?stock=low",
    returns: (status?: string) => (status ? `/admin/returns?status=${status}` : "/admin/returns"),
    return: (id: number) => `/admin/returns/${id}`,
    customers: (kind?: string) => (kind ? `/admin/customers?kind=${kind}` : "/admin/customers"),
    customer: (ref: string) => `/admin/customers/${ref}`,
    settings: (tab?: "shipping" | "payments" | "store") => (tab && tab !== "shipping" ? `/admin/settings?tab=${tab}` : "/admin/settings"),
  },
  returnsPolicy: "/returns-policy",
  privacyPolicy: "/privacy",
} as const;
