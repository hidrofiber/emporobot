import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { createAuthPage } from "@/lib/auth/page";

const page = createAuthPage({
  path: "/passwort-zuruecksetzen",
  titleKey: "resetTitle",
  descriptionKey: "resetDescription",
  Form: ResetPasswordForm,
});

export const generateMetadata = page.generateMetadata;

export default page.Page;
