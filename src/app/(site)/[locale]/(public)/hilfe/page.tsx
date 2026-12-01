import { createInfoPage } from "@/lib/info/route";

const page = createInfoPage("help");

export const generateMetadata = page.generateMetadata;

export default page.Page;
