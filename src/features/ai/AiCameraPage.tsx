import { useCamera, type Camera } from '@/features/ai/camera/useCamera.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { AiStudio } from './AiStudio.tsx'
import './ai.css'

/**
 * Opened in this tab from /ai. The client takes ONE picture with the camera, may add
 * extra photos of the wanted look, then describes it and asks AI. The stream is only a viewfinder:
 * nothing is sent until the picture is taken.
 */
export function AiCameraPage() {
  const camera = useCamera()
  return (
    <main className="ai ai-camera">
      <header className="ai-camera__head">
        <h1>AI Камера</h1>
        <Button variant="quiet" onClick={() => window.close()}>
          Закрыть
        </Button>
      </header>
      {camera.snapshot ? <SnapshotStep camera={camera} snapshot={camera.snapshot} /> : <Viewfinder camera={camera} />}
    </main>
  )
}

function SnapshotStep({ camera, snapshot }: { camera: Camera; snapshot: File }) {
  return (
    <section className="ai-camera__step ai-camera__step--wide" aria-label="Снимок и запрос к AI">
      <AiStudio photo={snapshot} allowReferences />
      <Button variant="normal" onClick={() => camera.setSnapshot(null)}>
        Переснять
      </Button>
    </section>
  )
}

function Viewfinder({ camera }: { camera: Camera }) {
  const mirror = camera.facing === 'user' ? ' ai-camera__video--mirror' : ''
  return (
    <section className="ai-camera__step" aria-label="Камера">
      <div className="ai-camera__frame">
        <video ref={camera.videoRef} className={`ai-camera__video${mirror}`} playsInline muted />
      </div>
      {camera.cameraError ? <ErrorMessage>{camera.cameraError}</ErrorMessage> : null}
      <div className="ai-camera__controls">
        <Button variant="primary" disabled={!camera.ready} onClick={camera.takePicture}>
          Сделать снимок
        </Button>
        <Button variant="normal" onClick={() => camera.setFacing((f) => (f === 'user' ? 'environment' : 'user'))}>
          Сменить камеру
        </Button>
      </div>
    </section>
  )
}
