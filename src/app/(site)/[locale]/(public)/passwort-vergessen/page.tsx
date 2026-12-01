import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { createAuthPage } from "@/lib/auth/page";

const page = createAuthPage({
  path: "/passwort-vergessen",
  titleKey: "forgotTitle",
  descriptionKey: "forgotDescription",
  Form: ForgotPasswordForm,
});

export const generateMetadata = page.generateMetadata;

export default page.Page;
