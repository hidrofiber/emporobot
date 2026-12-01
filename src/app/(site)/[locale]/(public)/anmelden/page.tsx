import { SignInForm } from "@/components/auth/sign-in-form";
import { createAuthPage } from "@/lib/auth/page";

const page = createAuthPage({
  path: "/anmelden",
  titleKey: "signInTitle",
  descriptionKey: "signInDescription",
  Form: SignInForm,
});

export const generateMetadata = page.generateMetadata;

export default page.Page;
