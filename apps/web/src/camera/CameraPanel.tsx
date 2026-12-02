import { useI18n } from '../i18n/locale.js'
import {
    type ReactNode,
    type RefObject,
    useEffect,
    useId,
    useRef,
    useState,
} from 'react'

import { Button } from '../design/index.js'
import { type UseCameraResult } from './useCamera.js'

/** Props do painel de câmera: recebe o resultado do hook `useCamera`. */
export interface CameraPanelProps {
    camera: UseCameraResult
    /**
     * Ref externa opcional para o `<video>`, de modo que o componente pai
     * (ex.: a rodada) possa ler frames do mesmo elemento.
     */
    videoRef?: RefObject<HTMLVideoElement | null>
    /** Conteúdo sobreposto ao vídeo (ex.: o esqueleto da mão), dentro do mesmo quadro. */
    overlay?: ReactNode
    hideInactivePreview?: boolean
    collapsiblePreview?: boolean
    externalActivation?: boolean
    footer?: ReactNode
}

/**
 * Painel de câmera: botão para ativar/parar, preview local mudo, indicador
 * visível de câmera ativa e instruções quando a permissão é negada ou a câmera
 * está indisponível. Nenhuma requisição ao modelo/servidor acontece aqui.
 */
export function CameraPanel({
    camera,
    videoRef: externalRef,
    overlay,
    hideInactivePreview = false,
    collapsiblePreview = false,
    externalActivation = false,
    footer,
}: CameraPanelProps) {
    const { t } = useI18n()
    const { status, stream, isActive, stop } = camera
    const previewId = useId()
    const [previewOpen, setPreviewOpen] = useState(false)
    const internalRef = useRef<HTMLVideoElement>(null)
    const videoRef = externalRef ?? internalRef

    // Liga a stream ao elemento <video> quando ela muda.
    useEffect(() => {
        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        if (stream) {
            // `play()` pode rejeitar se o elemento for desmontado; ignoramos.
            void video.play().catch(() => undefined)
        }
    }, [stream, videoRef])

    const previewCollapsed = collapsiblePreview && !previewOpen

    const indicator = isActive && (
        <span
            className="camera-indicator"
            role="status"
            data-testid="camera-active-indicator"
        >
            <span className="camera-indicator-dot" aria-hidden="true" />
            {t.cameraActive}
        </span>
    )

    return (
        <section aria-labelledby="camera-heading" className="camera-panel">
            <h2 id="camera-heading">{t.camera}</h2>

            {collapsiblePreview && isActive && (
                <div className="camera-preview-toggle">
                    {indicator}
                    <button
                        className="ds-button ds-button--text"
                        type="button"
                        aria-expanded={previewOpen}
                        aria-controls={previewId}
                        onClick={() => setPreviewOpen((open) => !open)}
                    >
                        {previewOpen
                            ? 'Ocultar prévia'
                            : 'Ver prévia da câmera'}
                    </button>
                </div>
            )}
            <div
                id={previewId}
                className="camera-preview-wrapper"
                data-collapsed={previewCollapsed || undefined}
                aria-hidden={previewCollapsed || undefined}
                hidden={hideInactivePreview && !isActive}
            >
                <video
                    ref={videoRef}
                    className="camera-preview"
                    muted
                    playsInline
                    // Rótulo acessível para o preview da câmera.
                    aria-label={t.cameraPreview}
                    data-testid="camera-preview"
                    hidden={!isActive}
                />
                {overlay}
                {!collapsiblePreview && indicator}
            </div>

            {isActive ? (
                <div className="camera-actions">
                    <Button onClick={stop}>{t.cameraStop}</Button>
                </div>
            ) : (
                !externalActivation && <CameraActivation camera={camera} />
            )}

            {/* Estado anunciado a tecnologias assistivas. */}
            <p
                className="sr-only"
                aria-live="polite"
                data-testid="camera-status"
            >
                {statusLabel(status, t)}
            </p>

            {footer}
        </section>
    )
}

/** Permite colocar a ativação e sua recuperação junto da entrada de um jogo. */
export function CameraActivation({ camera }: { camera: UseCameraResult }) {
    const { t, locale } = useI18n()
    const { status, isActive, errorMessage, start } = camera
    if (isActive)
        return (
            <p className="camera-activation-status" role="status">
                {t.cameraActive}
            </p>
        )
    const requesting = status === 'requesting'
    return (
        <div className="camera-activation">
            <div className="camera-actions">
                <Button onClick={() => void start()} disabled={requesting}>
                    {requesting ? t.cameraRequest : t.cameraEnable}
                </Button>
            </div>
            {errorMessage && (
                <div className="camera-error" role="alert">
                    <p>
                        {locale === 'pt-BR'
                            ? errorMessage
                            : statusLabel(status, t)}
                    </p>
                    {status === 'denied' && (
                        <p className="camera-error-hint">{t.cameraRetry}</p>
                    )}
                </div>
            )}
        </div>
    )
}

/** Rótulo textual de cada estado, para o anúncio em `aria-live`. */
function statusLabel(
    status: UseCameraResult['status'],
    t: ReturnType<typeof useI18n>['t'],
): string {
    switch (status) {
        case 'idle':
            return t.cameraIdle
        case 'requesting':
            return t.cameraRequesting
        case 'active':
            return t.cameraActiveStatus
        case 'denied':
            return t.cameraDenied
        case 'unavailable':
            return t.cameraUnavailable
        case 'error':
            return t.cameraError
    }
}
