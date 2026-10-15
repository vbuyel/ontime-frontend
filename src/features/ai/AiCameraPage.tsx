import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { AiStudio } from './AiStudio.tsx'
import './ai.css'

const MAX_EDGE = 1280
type Facing = 'user' | 'environment'

/**
 * Opened in its own window from /ai. The client takes ONE picture with the camera, may add
 * extra photos of the wanted look, then describes it and asks AI. The stream is only a viewfinder: nothing is sent until
 * the picture is taken.
 */
export function AiCameraPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [facing, setFacing] = useState<Facing>('user')
  const [ready, setReady] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [snapshot, setSnapshot] = useState<File | null>(null)

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setReady(false)
  }, [])

  useEffect(() => {
    if (snapshot) return
    let cancelled = false
    async function start() {
      setCameraError(null)
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Камера недоступна в этом браузере (нужен HTTPS или localhost).')
        return
      }
      try {
        // `ideal` facingMode is silently ignored by some mobile browsers, so ask for the
        // exact camera first and only then fall back to looser constraints.
        const size = { width: { ideal: 1280 }, height: { ideal: 960 } }
        const attempts: MediaTrackConstraints[] = [
          { facingMode: { exact: facing }, ...size },
          { facingMode: { exact: facing } },
          { facingMode: { ideal: facing } },
        ]
        let media: MediaStream | null = null
        for (const video of attempts) {
          try {
            media = await navigator.mediaDevices.getUserMedia({ audio: false, video })
            break
          } catch (error) {
            if (cancelled) return
            if (error instanceof DOMException && error.name === 'NotAllowedError') throw error
          }
        }
        if (!media) throw new Error('no camera')
        if (cancelled) {
          media.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = media
        const video = videoRef.current
        if (video) {
          video.srcObject = media
          await video.play().catch(() => undefined)
        }
        setReady(true)
      } catch {
        if (!cancelled) setCameraError('Нет доступа к камере. Разрешите её в настройках браузера.')
      }
    }
    void start()
    return () => {
      cancelled = true
      stop()
    }
  }, [facing, snapshot, stop])

  function takePicture() {
    const video = videoRef.current
    if (!video || !ready || video.videoWidth === 0) return
    const scale = Math.min(1, MAX_EDGE / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    const context = canvas.getContext('2d')
    if (!context) return
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError('Не удалось сделать снимок. Попробуйте ещё раз.')
          return
        }
        stop()
        setSnapshot(new File([blob], 'photo.jpg', { type: 'image/jpeg' }))
      },
      'image/jpeg',
      0.9,
    )
  }

  return (
    <main className="ai ai-camera">
      <header className="ai-camera__head">
        <h1>AI Камера</h1>
        <Button variant="quiet" onClick={() => window.close()}>
          Закрыть
        </Button>
      </header>

      {snapshot ? (
        <section className="ai-camera__step ai-camera__step--wide" aria-label="Снимок и запрос к AI">
          <AiStudio photo={snapshot} allowReferences />
          <Button variant="normal" onClick={() => setSnapshot(null)}>
            Переснять
          </Button>
        </section>
      ) : (
        <section className="ai-camera__step" aria-label="Камера">
          <div className="ai-camera__frame">
            <video
              ref={videoRef}
              className={`ai-camera__video${facing === 'user' ? ' ai-camera__video--mirror' : ''}`}
              playsInline
              muted
            />
          </div>
          {cameraError ? <ErrorMessage>{cameraError}</ErrorMessage> : null}
          <div className="ai-camera__controls">
            <Button variant="primary" disabled={!ready} onClick={takePicture}>
              Сделать снимок
            </Button>
            <Button
              variant="normal"
              onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
            >
              Сменить камеру
            </Button>
          </div>
        </section>
      )}
    </main>
  )
}
