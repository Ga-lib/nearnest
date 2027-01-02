import { useEffect, useState } from 'react';
import { api } from './api.js';

// Sets the page's title and its description for search engines.
export function usePage(title, description) {
  useEffect(() => {
    document.title = title ? `${title} - NearNest` : 'NearNest - rooms and flats for rent in Dhaka';
    document.querySelector('meta[name="description"]').content = description;
  }, [title, description]);
}

// Loads one API path. It loads again when `who` changes or reload() is called;
// the old data stays on screen meanwhile.
export function useLoad(path, who) {
  const [state, setState] = useState({ path, data: null, error: null });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setState((s) => ({ path, data: s.path === path ? s.data : null, error: null }));
    api(path, { signal })
      .then((data) => { if (!signal.aborted) setState({ path, data, error: null }); })
      .catch((error) => { if (!signal.aborted) setState({ path, data: null, error }); });
    return () => controller.abort();
  }, [path, who, tries]);
  return { data: state.data, error: state.error, reload: () => setTries((n) => n + 1) };
}

// Uses the browser's own rules and wording, but shows each message under its field.
export function useFieldErrors() {
  const [errors, setErrors] = useState({});
  return {
    errors,
    clear: () => setErrors({}),
    check(form) {
      const bad = [...form.elements].filter((el) => el.name && !el.checkValidity());
      setErrors(Object.fromEntries(bad.map((el) => [el.name, el.validationMessage])));
      bad[0]?.focus();
      return bad.length === 0;
    },
    // The server answers "field: message". Returns the text that belongs to no field.
    fromServer(error, form) {
      const [, name, text] = error.message.match(/^(\w+): (.+)$/) ?? [];
      const field = name && form.elements[name];
      if (!field) return error.message;
      setErrors({ [name]: text });
      field.focus();
      return '';
    },
  };
}
