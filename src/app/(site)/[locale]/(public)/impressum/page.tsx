import { createLegalPage } from "@/lib/legal/route";

const page = createLegalPage("impressum");

export const generateMetadata = page.generateMetadata;

export default page.LegalPage;
