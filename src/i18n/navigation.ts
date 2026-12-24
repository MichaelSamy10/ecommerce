import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

// Locale-aware replacements for next/link and next/navigation.
const navigation = createNavigation(routing);
export const { Link, usePathname, useRouter, getPathname } = navigation;

/** Locale-aware redirect, typed as never returning so code after it knows the page stopped. */
export function redirect(...args: Parameters<typeof navigation.redirect>): never {
  navigation.redirect(...args);
  throw new Error("redirect() did not stop rendering");
}
