import { RegisterForm } from "@/components/auth/register-form";
import { createAuthPage } from "@/lib/auth/page";

const page = createAuthPage({
  path: "/registrieren",
  titleKey: "registerTitle",
  descriptionKey: "registerDescription",
  Form: RegisterForm,
});

export const generateMetadata = page.generateMetadata;

export default page.Page;
