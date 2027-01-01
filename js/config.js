// The one address the app may fetch from: also in the Content-Security-Policy of index.html and hosting.vercel.json.
// The publishable key only names the project. Reading needs the access key, which comes from the private link.
export const DATABASE = {
  url: 'https://ycglwjwngvkioxerspzd.supabase.co/rest/v1/rpc/bal_fetch',
  key: 'sb_publishable_HKCbXd6PkfQzTEAXPtVMKg_kELMcSsg',
};
