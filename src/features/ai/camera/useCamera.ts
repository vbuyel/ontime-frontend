import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { requestCamera, snapshotOf, stopTracks, type Facing } from '@/features/ai/camera/media.ts'

const unsupported = 'Камера недоступна в этом браузере (нужен HTTPS или localhost).'
const refused = 'Нет доступа к камере. Разрешите её в настройках браузера.'

type CameraTargets = {
  videoRef: RefObject<HTMLVideoElement | null>
  streamRef: RefObject<MediaStream | null>
  setReady: (ready: boolean) => void
  setCameraError: (text: string | null) => void
}

/** Opens the chosen camera into the video element; `cancelled` stops a start that is no longer wanted. */
async function startCamera(facing: Facing, cancelled: () => boolean, targets: CameraTargets) {
  targets.setCameraError(null)
  if (!navigator.mediaDevices?.getUserMedia) return targets.setCameraError(unsupported)
  try {
    const media = await requestCamera(facing, cancelled)
    if (!media) return
    if (cancelled()) return stopTracks(media)
    targets.streamRef.current = media
    const video = targets.videoRef.current
    if (video) {
      video.srcObject = media
      await video.play().catch(() => undefined)
    }
    targets.setReady(true)
  } catch {
    if (!cancelled()) targets.setCameraError(refused)
  }
}

function stopStream(streamRef: RefObject<MediaStream | null>, setReady: (ready: boolean) => void) {
  stopTracks(streamRef.current)
  streamRef.current = null
  setReady(false)
}

/** The viewfinder runs until a snapshot is taken; switching cameras restarts it. */
function useViewfinder(facing: Facing, snapshot: File | null) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const stop = useCallback(() => stopStream(streamRef, setReady), [])
  useEffect(() => {
    if (snapshot) return
    let cancelled = false
    void startCamera(facing, () => cancelled, { videoRef, streamRef, setReady, setCameraError })
    return () => {
      cancelled = true
      stop()
    }
  }, [facing, snapshot, stop])
  return { videoRef, ready, cameraError, setCameraError, stop }
}

export function useCamera() {
  const [facing, setFacing] = useState<Facing>('user')
  const [snapshot, setSnapshot] = useState<File | null>(null)
  const viewfinder = useViewfinder(facing, snapshot)
  const camera = { ...viewfinder, facing, setFacing, snapshot, setSnapshot }
  return { ...camera, takePicture: () => takePicture(camera) }
}

type CameraState = Pick<ReturnType<typeof useCamera>, 'videoRef' | 'ready' | 'setCameraError' | 'setSnapshot' | 'stop'>

function takePicture({ videoRef, ready, setCameraError, setSnapshot, stop }: CameraState) {
  const video = videoRef.current
  if (!video || !ready || video.videoWidth === 0) return
  snapshotOf(video, (blob) => {
    if (!blob) return setCameraError('Не удалось сделать снимок. Попробуйте ещё раз.')
    stop()
    setSnapshot(new File([blob], 'photo.jpg', { type: 'image/jpeg' }))
  })
}

export type Camera = ReturnType<typeof useCamera>
