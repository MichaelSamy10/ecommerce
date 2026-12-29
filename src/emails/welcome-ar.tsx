import Welcome, { type WelcomeProps } from "./welcome";

/** The Arabic welcome email, for the email preview only (`npm run email:dev`). */
export default function WelcomeArabic(props: WelcomeProps) {
  return <Welcome {...props} />;
}

WelcomeArabic.PreviewProps = { ...Welcome.PreviewProps, locale: "ar", name: "مريم أحمد" } satisfies WelcomeProps as WelcomeProps;
