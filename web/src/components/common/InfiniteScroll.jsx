import { useEffect, useRef, useState } from 'react';

export default function InfiniteScroll({ shown, total, onLoadMore }) {
  const ref = useRef(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const hasMore = shown < total;

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      await onLoadMore();
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || !hasMore || loading || failed) return undefined;
    const observer = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && loadRef.current(),
      { root: el.closest('.scrollable-content'), rootMargin: '0px 0px 240px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shown, hasMore, loading, failed]);

  if (!hasMore) return null;

  return (
    <div ref={ref} className="infinite-end" aria-live="polite">
      {failed ? (
        <>
          <span>Couldn't load more.</span>
          <button type="button" className="btn btn-secondary sm" onClick={load}>
            Retry
          </button>
        </>
      ) : (
        <>
          <span className="spinner" aria-hidden="true" />
          <span>Loading more…</span>
        </>
      )}
    </div>
  );
}
