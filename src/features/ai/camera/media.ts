const MAX_EDGE = 1280

export type Facing = 'user' | 'environment'

export function stopTracks(media: MediaStream | null) {
  media?.getTracks().forEach((track) => track.stop())
}

/**
 * `ideal` facingMode is silently ignored by some mobile browsers, so ask for the exact camera
 * first and only then fall back to looser constraints.
 */
function attempts(facing: Facing): MediaTrackConstraints[] {
  const size = { width: { ideal: 1280 }, height: { ideal: 960 } }
  return [
    { facingMode: { exact: facing }, ...size },
    { facingMode: { exact: facing } },
    { facingMode: { ideal: facing } },
  ]
}

/** The camera stream, or null when cancelled meanwhile. A refusal or no camera at all throws. */
export async function requestCamera(facing: Facing, cancelled: () => boolean): Promise<MediaStream | null> {
  for (const video of attempts(facing)) {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: false, video })
    } catch (error) {
      if (cancelled()) return null
      if (error instanceof DOMException && error.name === 'NotAllowedError') throw error
    }
  }
  throw new Error('no camera')
}

/** The current frame as a JPEG, scaled down to at most 1280 px on the long edge. */
export function snapshotOf(video: HTMLVideoElement, done: (blob: Blob | null) => void) {
  const scale = Math.min(1, MAX_EDGE / Math.max(video.videoWidth, video.videoHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  const context = canvas.getContext('2d')
  if (!context) return
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  canvas.toBlob(done, 'image/jpeg', 0.9)
}
