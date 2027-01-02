import { label } from '../api.js';
import { Field } from './ui.jsx';

export default function Filters({ filters, options, onChange, showText, onClose }) {
  const { areas = [], types = [] } = options.data ?? {};
  const number = (name, text) => (
    <Field label={text} inputMode="numeric" maxLength={7} autoComplete="off" value={filters[name]}
      onChange={(e) => onChange({ [name]: e.target.value.replace(/\D/g, '') })} />
  );
  const choice = (name, text, values) => (
    <Field label={text} as="select" value={filters[name]} onChange={(e) => onChange({ [name]: e.target.value })}>
      <option value="">Any</option>
      {values.map((v) => <option key={v} value={v}>{typeof v === 'number' ? `${v} or more` : label(v)}</option>)}
    </Field>
  );
  return (
    <div className="filters" id="filters" role="group" aria-label="Filters">
      {choice('type', 'Type', types)}
      {choice('area', 'Area', areas)}
      {options.error && (
        <p className="field-error wide" role="alert">
          Types and areas did not load. <button type="button" className="link" onClick={options.reload}>Try again</button>
        </p>
      )}
      <div className="wide">{choice('rooms', 'Rooms', [1, 2, 3, 4])}</div>
      {number('minPrice', 'Lowest rent (৳)')}
      {number('maxPrice', 'Highest rent (৳)')}
      {number('minSize', 'Smallest size (sq ft)')}
      {number('maxSize', 'Largest size (sq ft)')}
      <button type="button" className="primary wide" onClick={onClose}>{showText}</button>
    </div>
  );
}
