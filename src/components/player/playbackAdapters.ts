import { WHEPClient } from '../../libs/whep'

import type { MoyuPlayerSource } from './playerSources'

interface PlaybackAdapterOptions {
  video: HTMLVideoElement
  source: MoyuPlayerSource
  iceServers: RTCIceServer[]
  signal: AbortSignal
  onReady: () => void
  onError: (error: Error) => void
}

export async function attachPlaybackSource(options: PlaybackAdapterOptions) {
  switch (options.source.protocol) {
    case 'webrtc':
      return attachWebRtc(options)
    case 'hls':
      return attachHls(options)
    case 'flv':
      return attachFlv(options)
  }
}

function attachWebRtc({ video, source, iceServers, signal, onReady, onError }: PlaybackAdapterOptions) {
  const pc = new RTCPeerConnection({ iceServers })
  const whep = new WHEPClient()
  signal.addEventListener('abort', () => {
    void whep.stop().catch(() => {
      // The server may already have closed the session.
    })
  }, { once: true })

  pc.addTransceiver('audio', { direction: 'recvonly' })
  pc.addTransceiver('video', { direction: 'recvonly' })

  pc.ontrack = (event) => {
    const [stream] = event.streams
    if (!signal.aborted && !video.srcObject && stream) {
      video.srcObject = stream
      onReady()
    }
  }

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') {
      onError(new Error('WebRTC connection failed'))
    }
  }

  return whep.view(pc, source.url, undefined, signal)
}

async function attachHls({ video, source, signal, onReady, onError }: PlaybackAdapterOptions) {
  if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = source.url
    video.load()
    onReady()
    return
  }

  const { default: Hls } = await import('hls.js')
  signal.throwIfAborted()
  if (!Hls.isSupported()) {
    throw new Error('HLS is not supported by this browser')
  }

  const hls = new Hls({
    lowLatencyMode: true,
    liveSyncDurationCount: 3
  })
  signal.addEventListener('abort', () => hls.destroy(), { once: true })
  hls.on(Hls.Events.MANIFEST_PARSED, onReady)
  hls.on(Hls.Events.ERROR, (_, data) => {
    if (data.fatal) {
      onError(new Error(`HLS playback failed: ${data.type}`))
    }
  })
  hls.loadSource(source.url)
  hls.attachMedia(video)
}

async function attachFlv({ video, source, signal, onReady, onError }: PlaybackAdapterOptions) {
  const { default: flvjs } = await import('flv.js')
  signal.throwIfAborted()
  if (!flvjs.isSupported()) {
    throw new Error('FLV is not supported by this browser')
  }

  const player = flvjs.createPlayer(
    { type: 'flv', isLive: true, url: source.url },
    {
      enableStashBuffer: false,
      autoCleanupSourceBuffer: true,
      autoCleanupMaxBackwardDuration: 30,
      autoCleanupMinBackwardDuration: 10
    }
  )

  signal.addEventListener('abort', () => player.destroy(), { once: true })
  player.on(flvjs.Events.ERROR, (_type: string, detail: string) => {
    onError(new Error(`FLV playback failed: ${detail}`))
  })
  player.attachMediaElement(video)
  player.load()
  onReady()
}
