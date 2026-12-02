/** Turns a business name into a URL-safe slug ("Classic Cuts & Co." -> "classic-cuts-co"). */
function slugify(text) {
  const slug = String(text)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return slug.length >= 3 ? slug : `business${slug ? `-${slug}` : ''}`;
}

module.exports = { slugify };
