'use client'

type ScrollLockSnapshot = {
  scrollX: number
  scrollY: number
  htmlOverflow: string
  htmlOverscrollBehavior: string
  bodyOverflow: string
  bodyOverscrollBehavior: string
  bodyPaddingRight: string
  bodyPosition: string
  bodyTop: string
  bodyLeft: string
  bodyRight: string
  bodyWidth: string
  priorScrollLockAttribute: string | null
  isIOS: boolean
}

let bodyScrollLockCount = 0
let scrollLockSnapshot: ScrollLockSnapshot | null = null

function dispatchBodyScrollLock(locked: boolean) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('finnexus:body-scroll-lock', { detail: { locked } }))
}

/** Shared reference-counted lock for all document overlays. */
export function lockBodyScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => undefined

  bodyScrollLockCount += 1

  if (bodyScrollLockCount === 1) {
    const html = document.documentElement
    const body = document.body
    const scrollX = window.scrollX
    const scrollY = window.scrollY
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

    scrollLockSnapshot = {
      scrollX,
      scrollY,
      htmlOverflow: html.style.overflow,
      htmlOverscrollBehavior: html.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyOverscrollBehavior: body.style.overscrollBehavior,
      bodyPaddingRight: body.style.paddingRight,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      priorScrollLockAttribute: body.getAttribute('data-scroll-locked'),
      isIOS,
    }

    const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth)
    const currentPaddingRight = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0

    html.style.overflow = 'hidden'
    html.style.overscrollBehavior = 'none'
    body.style.overflow = 'hidden'
    body.style.overscrollBehavior = 'none'

    if (scrollbarWidth > 0) body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`

    // iOS Safari does not consistently honor overflow:hidden on the document.
    // Pin the body at its current scroll offset and restore it exactly on close.
    if (isIOS) {
      body.style.position = 'fixed'
      body.style.top = `-${scrollY}px`
      body.style.left = `-${scrollX}px`
      body.style.right = '0'
      body.style.width = '100%'
    }

    body.setAttribute('data-scroll-locked', 'true')
    dispatchBodyScrollLock(true)
  }

  let released = false
  return () => {
    if (released) return
    released = true
    bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1)
    if (bodyScrollLockCount !== 0 || !scrollLockSnapshot) return

    const snapshot = scrollLockSnapshot
    scrollLockSnapshot = null
    const html = document.documentElement
    const body = document.body

    html.style.overflow = snapshot.htmlOverflow
    html.style.overscrollBehavior = snapshot.htmlOverscrollBehavior
    body.style.overflow = snapshot.bodyOverflow
    body.style.overscrollBehavior = snapshot.bodyOverscrollBehavior
    body.style.paddingRight = snapshot.bodyPaddingRight
    body.style.position = snapshot.bodyPosition
    body.style.top = snapshot.bodyTop
    body.style.left = snapshot.bodyLeft
    body.style.right = snapshot.bodyRight
    body.style.width = snapshot.bodyWidth

    if (snapshot.priorScrollLockAttribute === null) body.removeAttribute('data-scroll-locked')
    else body.setAttribute('data-scroll-locked', snapshot.priorScrollLockAttribute)

    if (snapshot.isIOS) window.scrollTo(snapshot.scrollX, snapshot.scrollY)
    dispatchBodyScrollLock(false)
  }
}

