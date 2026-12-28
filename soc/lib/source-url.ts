/** Link nằm trên trang thông báo cho người bán của chính sàn. */
export const isOfficialUrl = (url: string) => /^https:\/\/(banhang\.shopee\.vn|seller-vn\.tiktok\.com)\//.test(url);
