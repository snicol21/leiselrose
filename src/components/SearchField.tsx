import type { ChangeEvent, ReactNode } from 'react'

export function SearchField({
  id,
  label,
  placeholder,
  value,
  defaultValue,
  name,
  onChange,
  trailing,
  inputClassName,
}: {
  id: string
  label: string
  placeholder: string
  value?: string
  defaultValue?: string
  name?: string
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void
  trailing?: ReactNode
  inputClassName?: string
}) {
  return (
    <div className="search-field">
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <svg className="search-field-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <circle cx="11" cy="11" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M16 16.2 20 20.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <input
        id={id}
        name={name}
        className={`search search-field-input${trailing ? ' search-field-input-clearable' : ''}${
          inputClassName ? ` ${inputClassName}` : ''
        }`}
        type="search"
        placeholder={placeholder}
        aria-label={label}
        value={value}
        defaultValue={defaultValue}
        enterKeyHint="search"
        autoComplete="off"
        onChange={onChange}
      />
      {trailing}
    </div>
  )
}
