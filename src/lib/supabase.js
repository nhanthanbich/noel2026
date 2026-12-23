// Kết nối Supabase khởi tạo lười (lazy) và bất đồng bộ:
// nếu thiếu cấu hình, ứng dụng vẫn chạy (Studio hoạt động, chỉ tính năng
// xuất bản/lưu trữ bị tắt) thay vì ném lỗi làm trắng trang.
let cachedClient = null;
let cachedPromise = null;

export function getSupabaseConfig() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (url && anonKey) return { url, anonKey };
  return null;
}

export function getSupabase() {
  if (cachedClient) return Promise.resolve(cachedClient);
  if (!cachedPromise) {
    const cfg = getSupabaseConfig();
    if (!cfg) return Promise.resolve(null);
    cachedPromise = import("@supabase/supabase-js").then(({ createClient }) => {
      cachedClient = createClient(cfg.url, cfg.anonKey);
      return cachedClient;
    });
  }
  return cachedPromise;
}
