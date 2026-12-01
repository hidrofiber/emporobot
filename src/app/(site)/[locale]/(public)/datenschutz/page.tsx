import { createLegalPage } from "@/lib/legal/route";

const page = createLegalPage("datenschutz");

export const generateMetadata = page.generateMetadata;

export default page.LegalPage;
