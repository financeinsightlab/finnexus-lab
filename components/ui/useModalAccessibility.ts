'use client'

import { useEffect, useRef, type RefObject } from 'react'

import { lockBodyScroll } from './bodyScrollLock'

type FocusTargetRef = RefObject<HTMLElement | null>

type ModalAccessibilityOptions = {
  /** Focus this control on open instead of the first focusable child. */
  initialFocusRef?: FocusTargetRef
  /** Return focus here on close instead of the element focused before opening. */
  restoreFocusRef?: FocusTargetRef
  /** Disable this only for a non-modal popover that must leave the page scrollable. */
  lockScroll?: boolean
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',')

function getFocusableElements(dialog: HTMLElement) {
  return Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((element) => {
    if (element.closest('[inert], [aria-hidden="true"]')) return false
    const style = window.getComputedStyle(element)
    return style.display !== 'none' && style.visibility !== 'hidden'
  })
}

/**
 * Adds focus entry, a Tab loop, Escape handling, focus restoration, and a
 * reference-counted document scroll lock to an open modal/drawer.
 */
export function useModalAccessibility<TElement extends HTMLElement>(
  active: boolean,
  dialogRef: RefObject<TElement | null>,
  onClose: () => void,
  options: ModalAccessibilityOptions = {},
) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const { initialFocusRef, restoreFocusRef, lockScroll = true } = options

  useEffect(() => {
    if (!active || !lockScroll) return
    return lockBodyScroll()
  }, [active, lockScroll])

  useEffect(() => {
    if (!active || typeof document === 'undefined') return

    const dialog = dialogRef.current
    if (!dialog) return

    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    const explicitRestoreTarget = restoreFocusRef?.current
    const requestedFocus = initialFocusRef?.current
    const initialFocus = requestedFocus && dialog.contains(requestedFocus)
      ? requestedFocus
      : getFocusableElements(dialog)[0] ?? dialog

    const focusFrame = window.requestAnimationFrame(() => {
      initialFocus.focus({ preventScroll: true })
    })

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onCloseRef.current()
        return
      }

      if (event.key !== 'Tab') return
      const focusable = getFocusableElements(dialog)

      if (focusable.length === 0) {
        event.preventDefault()
        dialog.focus({ preventScroll: true })
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const activeElement = document.activeElement

      if (!dialog.contains(activeElement)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus({ preventScroll: true })
      } else if (event.shiftKey && (activeElement === first || activeElement === dialog)) {
        event.preventDefault()
        last.focus({ preventScroll: true })
      } else if (!event.shiftKey && (activeElement === last || activeElement === dialog)) {
        event.preventDefault()
        first.focus({ preventScroll: true })
      }
    }

    document.addEventListener('keydown', handleKeyDown, true)

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      window.cancelAnimationFrame(focusFrame)

      const restoreTarget = explicitRestoreTarget ?? previouslyFocused
      if (!restoreTarget?.isConnected || restoreTarget.closest('[inert], [aria-hidden="true"]')) return

      window.requestAnimationFrame(() => {
        restoreTarget.focus({ preventScroll: true })
      })
    }
  }, [active, dialogRef, initialFocusRef, restoreFocusRef])
}
