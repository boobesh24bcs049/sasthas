import { useCallback, useEffect, useState } from 'react';

export function useAdminSearch() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({ search: '', page: 1 });
  useEffect(() => {
    const timer = setTimeout(() => {
      const term = search.trim();
      setQuery((current) => current.search === term ? current : { search: term, page: 1 });
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const setPage = useCallback((page) => setQuery((current) => ({ ...current, page })), []);
  return { search, setSearch, debouncedSearch: query.search, page: query.page, setPage };
}

export function useAdminList(fetchList, params, page, setPage) {
  const [state, setState] = useState({ loading: true });
  const [revision, setRevision] = useState(0);
  const reload = () => setRevision((current) => current + 1);

  useEffect(() => {
    let current = true;
    setState((previous) => ({
      ...(previous.params === params ? previous : { data: previous.data ? [] : undefined }),
      params, loading: true, error: null,
    }));
    fetchList(`?${params}`)
      .then((result) => {
        if (!current) return;
        const lastPage = Math.max(1, result.meta?.totalPages || 0);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setState({ data: result.data, meta: result.meta, params, loading: false });
      })
      .catch((error) => {
        if (current) setState((previous) => ({ ...previous, error: error.message, loading: false }));
      });
    return () => { current = false; };
  }, [fetchList, params, page, revision, setPage]);

  return { state, reload };
}
