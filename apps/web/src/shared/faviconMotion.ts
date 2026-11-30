import spriteUrl from './favicon-frames.png'

const FRAME_SIZE = 32
const FRAME_MS = 60
const PAUSE_MS = 5000

async function readFrames(): Promise<string[]> {
    const sprite = new Image()
    sprite.src = spriteUrl
    await sprite.decode()

    if (sprite.height !== FRAME_SIZE || sprite.width % FRAME_SIZE !== 0) {
        return []
    }

    const canvas = document.createElement('canvas')
    canvas.width = FRAME_SIZE
    canvas.height = FRAME_SIZE
    const context = canvas.getContext('2d')
    if (!context) return []

    return Array.from({ length: sprite.width / FRAME_SIZE }, (_, index) => {
        context.drawImage(
            sprite,
            index * FRAME_SIZE,
            0,
            FRAME_SIZE,
            FRAME_SIZE,
            0,
            0,
            FRAME_SIZE,
            FRAME_SIZE,
        )
        return canvas.toDataURL('image/png')
    })
}

function installFaviconMotion(icon: HTMLLinkElement) {
    const idleHref = icon.href
    const idleSizes = icon.sizes.value
    const motion = window.matchMedia?.(
        '(prefers-reduced-motion: no-preference)',
    )
    if (!motion?.addEventListener) return
    let frames: Promise<string[]> | undefined
    let timer: number | undefined
    let playback = 0

    function showIdleIcon() {
        icon.sizes.value = idleSizes
        icon.href = idleHref
    }

    function play(sequence: string[], index = 0) {
        const frame = sequence[index]
        if (frame === undefined) {
            showIdleIcon()
            timer = window.setTimeout(() => play(sequence), PAUSE_MS)
            return
        }

        icon.sizes.value = `${FRAME_SIZE}x${FRAME_SIZE}`
        icon.href = frame
        timer = window.setTimeout(() => play(sequence, index + 1), FRAME_MS)
    }

    function syncPlayback() {
        const current = ++playback
        window.clearTimeout(timer)
        showIdleIcon()
        if (document.hidden || !motion.matches) return

        frames ??= readFrames().catch(() => [])
        void frames.then((sequence) => {
            if (current === playback && sequence.length > 0) play(sequence)
        })
    }

    motion.addEventListener('change', syncPlayback)
    document.addEventListener('visibilitychange', syncPlayback)
    syncPlayback()
}

const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
if (favicon) installFaviconMotion(favicon)
