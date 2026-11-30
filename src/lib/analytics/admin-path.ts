/** /admin, /de/admin und /en/admin, auch mit basePath und Slash am Ende. */
export function isAdminPath(pathname: string, basePath = ""): boolean {
  const bare = stripBase(pathname.split(/[?#]/, 1)[0] || "/", basePath);
  const path = bare.length > 1 && bare.endsWith("/") ? bare.slice(0, -1) : bare || "/";
  return (
    path === "/admin" ||
    path.startsWith("/admin/") ||
    path === "/de/admin" ||
    path.startsWith("/de/admin/") ||
    path === "/en/admin" ||
    path.startsWith("/en/admin/")
  );
}

export function publicPath(pathname: string, basePath = ""): string {
  const bare = stripBase(pathname.split(/[?#]/, 1)[0] || "/", basePath);
  if (!bare.startsWith("/")) return `/${bare}`;
  return bare;
}

function stripBase(pathname: string, basePath: string): string {
  if (!basePath) return pathname || "/";
  if (pathname === basePath) return "/";
  if (pathname.startsWith(`${basePath}/`)) return pathname.slice(basePath.length) || "/";
  return pathname || "/";
}
