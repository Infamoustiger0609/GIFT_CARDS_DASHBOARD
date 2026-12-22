// Cached, one-shot fetch of a cinema cube (shared by the cinema model and, in the cinema-only build, its filter context).
const cache = {}
export function loadOnce(key, url) {
  if (!cache[key]) {
    cache[key] = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .catch((err) => {
        cache[key] = null
        throw err
      })
  }
  return cache[key]
}
