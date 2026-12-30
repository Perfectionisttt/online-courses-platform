/**
 * Turns a stored lesson videoUrl into a YouTube embed URL.
 * Accepts watch?v=, youtu.be/, /embed/, /shorts/ and /live/ links.
 * Returns null for anything else (caller shows an "open video" link instead,
 * so arbitrary URLs are never iframed blindly).
 */
export function youtubeEmbedUrl(videoUrl: string | null | undefined): string | null {
  if (!videoUrl) return null;
  try {
    const url = new URL(videoUrl);
    const host = url.hostname.replace(/^www\.|^m\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') {
      id = url.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v');
      else {
        const parts = url.pathname.split('/').filter(Boolean);
        if (['embed', 'shorts', 'live'].includes(parts[0])) id = parts[1] ?? null;
      }
    }
    // YouTube ids are 11 chars of [A-Za-z0-9_-]; validate before embedding.
    if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
    return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
  } catch { return null; }
}
