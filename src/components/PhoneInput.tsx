'use client'

import { useLayoutEffect, useRef, type InputHTMLAttributes } from 'react'
import { formatPhoneInput, formatPhoneInputChange } from '@/lib/phone'

const PHONE_INPUT_PLACEHOLDER = '(801) 555-0123'

type PhoneInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'inputMode' | 'onChange'> & {
  onValueChange?: (value: string) => void
}

export function PhoneInput({
  value,
  defaultValue,
  onValueChange,
  onBlur,
  onFocus,
  placeholder = PHONE_INPUT_PLACEHOLDER,
  autoComplete = 'tel',
  ...props
}: PhoneInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const previousRef = useRef(formatPhoneInput(String(value ?? defaultValue ?? '')))
  const cursorRef = useRef<number | null>(null)
  const isControlled = value !== undefined
  const displayValue = isControlled ? formatPhoneInput(String(value ?? '')) : undefined

  useLayoutEffect(() => {
    const input = inputRef.current
    if (!input) return
    const formatted = formatPhoneInput(isControlled ? String(value ?? '') : input.value)
    if (input.value !== formatted) input.value = formatted
    previousRef.current = formatted
    if (cursorRef.current != null && document.activeElement === input) {
      const cursor = Math.min(cursorRef.current, formatted.length)
      input.setSelectionRange(cursor, cursor)
      cursorRef.current = null
    }
  }, [isControlled, value])

  function applyFormattedValue(input: HTMLInputElement) {
    const nextValue = input.value
    const selectionStart = input.selectionStart ?? nextValue.length
    const result = formatPhoneInputChange({
      previousValue: previousRef.current,
      nextValue,
      selectionStart,
    })
    previousRef.current = result.value
    cursorRef.current = result.selectionStart
    if (!isControlled) {
      input.value = result.value
      input.setSelectionRange(result.selectionStart, result.selectionStart)
      cursorRef.current = null
    } else if (input.value !== result.value) {
      input.value = result.value
    }
    onValueChange?.(result.value)
  }

  return (
    <input
      {...props}
      ref={inputRef}
      type="tel"
      inputMode="tel"
      autoComplete={autoComplete}
      placeholder={placeholder}
      defaultValue={isControlled ? undefined : formatPhoneInput(String(defaultValue ?? ''))}
      value={displayValue}
      onChange={(event) => applyFormattedValue(event.currentTarget)}
      onBlur={(event) => {
        const formatted = formatPhoneInput(event.currentTarget.value)
        if (event.currentTarget.value !== formatted) {
          event.currentTarget.value = formatted
          previousRef.current = formatted
          onValueChange?.(formatted)
        }
        onBlur?.(event)
      }}
      onFocus={(event) => {
        previousRef.current = event.currentTarget.value
        onFocus?.(event)
      }}
    />
  )
}
