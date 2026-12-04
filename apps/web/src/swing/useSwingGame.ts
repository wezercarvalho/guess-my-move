import type { ControlMode } from '@guess-my-move/swing'
import { type SwingOnlineBridge } from './multiplayerClient.js'
import { createOnlineTrainingCity, DEFAULT_SWING, type City } from '@guess-my-move/swing'
import {
    type RefObject,
    useEffect,
    useState,
    useSyncExternalStore,
} from 'react'

import {
    createMediaPipeHandTracker,
    delegatePreferenceFromSearch,
    realTwoHandGestureLoader,
} from '../tracker/mediapipeTracker.js'
import { createMediaPipeFaceTracker } from '../tracker/faceTracker.js'
import { type CityMap } from './cityCatalog.js'
import { createThreeRenderer } from './cityRenderer.js'
import { type SwingVisual } from './swingVisual.js'
import { AURORA_MAP } from './aurora.js'
import { fetchCity } from './loadCity.js'
import {
    SwingController,
    type SwingEnv,
    type SwingSnapshot,
} from './swingController.js'

/** Dependências injetáveis para teste; `loadCity` recebe o mapa validado pelo catálogo. */
export type SwingDeps = Omit<Partial<SwingEnv>, 'loadCity'> & {
    loadCity?: (map: CityMap) => Promise<City>
}

export interface UseSwingGameOptions {
    online?: SwingOnlineBridge
    map: CityMap
    cameraActive: boolean
    videoRef: RefObject<HTMLVideoElement | null>
    overlayRef: RefObject<HTMLCanvasElement | null>
    sceneRef: RefObject<HTMLCanvasElement | null>
    effectsRef: RefObject<HTMLCanvasElement | null>
    /** Lidas só na montagem; trocar as dependências exige remontar a tela. */
    deps?: SwingDeps
}

export interface SwingGameView extends SwingSnapshot {
    setExperimentalEyeTracking: (enabled: boolean) => void
    recalibrateEyes: () => void
    setControlMode: (mode: ControlMode) => void
    setPreparationHands: (count: 1 | 2) => void
    confirmPreparation: () => void
    recalibrate: () => void
    retryTrackers: () => void

    restart: () => void
    recenterHead: () => void
    setLookMode: (mode: 'auto' | 'face') => void
    setFaceSensitivity: (value: number) => void
    resize: (width: number, height: number) => void
    setVisual: (visual: SwingVisual) => Promise<boolean>
}

function resolveEnv(map: CityMap, deps: SwingDeps | undefined): SwingEnv {
    return {
        guidedPreparation: deps?.guidedPreparation ?? true,
        confirmGestureEntry: true,
        config: deps?.config ?? {
            ...DEFAULT_SWING,
            spawnHeight: map.spawnHeight,
        },
        createTracker:
            deps?.createTracker ??
            (() =>
                createMediaPipeHandTracker(
                    realTwoHandGestureLoader,
                    delegatePreferenceFromSearch(window.location.search),
                )),
        createFaceTracker:
            deps?.createFaceTracker ??
            (() =>
                createMediaPipeFaceTracker(
                    undefined,
                    delegatePreferenceFromSearch(window.location.search),
                )),
        loadCity: () =>
            deps?.loadCity
                ? deps.loadCity(map)
                : map.id === AURORA_MAP.id
                  ? Promise.resolve(createOnlineTrainingCity())
                  : fetchCity(`${import.meta.env.BASE_URL}${map.file}`),
        createRenderer: deps?.createRenderer ?? createThreeRenderer,
        requestFrame:
            deps?.requestFrame ??
            ((callback: () => void) => requestAnimationFrame(callback)),
        cancelFrame:
            deps?.cancelFrame ??
            ((handle: number) => cancelAnimationFrame(handle)),
        now: deps?.now ?? (() => performance.now()),
        keys: deps?.keys ?? window,
    }
}

/** Camada fina sobre o `SwingController`: cria o controlador uma vez e assina as mudanças. */
export function useSwingGame(options: UseSwingGameOptions): SwingGameView {
    const {
        map,
        cameraActive,
        videoRef,
        overlayRef,
        sceneRef,
        effectsRef,
        deps,
    } = options
    const [controller] = useState(() => {
        const instance = new SwingController({
            ...resolveEnv(map, deps),
            ...(options.online ? { online: options.online } : {}),
        })
        instance.setPreparationHands(2)
        return instance
    })
    const snapshot = useSyncExternalStore(
        controller.subscribe,
        controller.getSnapshot,
    )

    useEffect(() => {
        controller.attach({
            getVideo: () => videoRef.current,
            getOverlay: () => overlayRef.current,
            getScene: () => sceneRef.current,
            isSceneVisible: () => sceneRef.current?.closest('[hidden]') === null,
            getEffects: () => effectsRef.current,
            eyeTargetAllowed: (point) => {
                const stage = sceneRef.current?.parentElement
                if (!stage) return false
                const rect = stage.getBoundingClientRect()
                if (rect.width <= 0 || rect.height <= 0) return false
                const x = rect.left + point.x * rect.width,
                    y = rect.top + point.y * rect.height
                return !Array.from(
                    stage.querySelectorAll(
                        '.swing-hud, .swing-feedback, .swing-preparation-banner, [data-eye-exclude]',
                    ),
                ).some((element) => {
                    const box = element.getBoundingClientRect()
                    return (
                        x >= box.left &&
                        x <= box.right &&
                        y >= box.top &&
                        y <= box.bottom
                    )
                })
            },
        })
        return () => {
            controller.detach()
        }
    }, [controller, videoRef, overlayRef, sceneRef, effectsRef])

    useEffect(() => {
        controller.setCamera(cameraActive)
    }, [controller, cameraActive])

    return {
        ...snapshot,
        setExperimentalEyeTracking: controller.setExperimentalEyeTracking,
        recalibrateEyes: controller.recalibrateEyes,
        setControlMode: controller.setControlMode,
        setPreparationHands: controller.setPreparationHands,
        confirmPreparation: controller.confirmPreparation,
        recalibrate: controller.recalibrate,
        retryTrackers: controller.retryTrackers,
        restart: controller.restart,
        recenterHead: controller.recenterHead,
        setLookMode: controller.setLookMode,
        setFaceSensitivity: controller.setFaceSensitivity,
        resize: controller.resize,
        setVisual: controller.setVisual,
    }
}
