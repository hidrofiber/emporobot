import { themeInitScript } from "@/lib/theme";

export function ThemeBoot() {
  return <script id="emporobot-theme" dangerouslySetInnerHTML={{ __html: themeInitScript() }} />;
}
