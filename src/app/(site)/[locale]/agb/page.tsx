import { createLegalPage } from "@/lib/legal/route";

const page = createLegalPage("agb");

export const generateMetadata = page.generateMetadata;

export default page.LegalPage;
