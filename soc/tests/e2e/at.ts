// Đường dẫn trang SOC trong website Kho HN: at("/shopee") → "/soc/shopee/"
export const at = (path: string) => "/soc" + (path === "/" ? "/" : path.replace(/\/?$/, "/"));
