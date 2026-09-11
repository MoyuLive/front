export declare class WHEPClient extends EventTarget {
  constructor()
  view(
    pc: RTCPeerConnection,
    url: string,
    token?: string,
    signal?: AbortSignal
  ): Promise<void>
  stop(): Promise<void>
}
