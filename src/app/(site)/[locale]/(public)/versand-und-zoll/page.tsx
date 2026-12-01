import { createInfoPage } from "@/lib/info/route";

const page = createInfoPage("shipping");

export const generateMetadata = page.generateMetadata;

export default page.Page;
