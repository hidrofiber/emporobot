import { createInfoPage } from "@/lib/info/route";

const page = createInfoPage("dealers");

export const generateMetadata = page.generateMetadata;

export default page.Page;
