/* eslint-disable no-prototype-builtins */

const Extensions = {
  Core: {
    ServerSentEvents: 'urn:ietf:params:whep:ext:core:server-sent-events'
  }
}

async function waitForIceGatheringComplete(pc, signal) {
  if (signal?.aborted)
    throw new DOMException('The operation was aborted', 'AbortError')
  if (pc.iceGatheringState === 'complete') return

  await new Promise((resolve, reject) => {
    let settled = false
    const cleanup = () => {
      pc.removeEventListener('icegatheringstatechange', onStateChange)
      signal?.removeEventListener('abort', onAbort)
    }
    const onStateChange = () => {
      if (settled || pc.iceGatheringState !== 'complete') return
      settled = true
      cleanup()
      resolve()
    }
    const onAbort = () => {
      if (settled) return
      settled = true
      cleanup()
      reject(new DOMException('The operation was aborted', 'AbortError'))
    }

    pc.addEventListener('icegatheringstatechange', onStateChange)
    signal?.addEventListener('abort', onAbort, { once: true })
    if (signal?.aborted) {
      onAbort()
      return
    }
    onStateChange()
  })
}

export class WHEPClient extends EventTarget {
  async view(pc, url, token, signal) {
    //If already publishing
    if (this.pc) throw new Error('Already viewing')

    //Store pc object and token
    this.token = token
    this.pc = pc

    //Create SDP offer
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    await waitForIceGatheringComplete(pc, signal)
    const localOffer = pc.localDescription
    if (!localOffer?.sdp) throw new Error('Local SDP offer unavailable')

    //Request headers
    const headers = {
      'Content-Type': 'application/sdp'
    }

    //If token is set
    if (token) headers['Authorization'] = 'Bearer ' + token

    //Do the post request to the WHEP endpoint with the SDP offer
    const fetched = await fetch(url, {
      method: 'POST',
      body: localOffer.sdp,
      headers,
      signal
    })

    if (!fetched.ok)
      throw new Error('Request rejected with status ' + fetched.status)
    if (!fetched.headers.get('location')) {
      console.log(fetched.headers)
      throw new Error('Response missing location header')
    }

    //Get the resource url
    this.resourceURL = new URL(fetched.headers.get('location'), url)

    //Get the links
    const links = {}

    //If the response contained any
    if (fetched.headers.has('link')) {
      //Get all links headers
      const linkHeaders = fetched.headers.get('link').split(/,\s+(?=<)/)

      //For each one
      for (const header of linkHeaders) {
        try {
          let rel,
            params = {}
          //Split in parts
          const items = header.split(';')
          //Create url server
          const url = items[0]
            .trim()
            .replace(/<(.*)>/, '$1')
            .trim()
          //For each other item
          for (let i = 1; i < items.length; ++i) {
            //Split into key/val
            const subitems = items[i].split(/=(.*)/)
            //Get key
            const key = subitems[0].trim()
            //Unquote value
            const value = subitems[1]
              ? subitems[1].trim().replaceAll('"', '').replaceAll("'", '')
              : subitems[1]
            //Check if it is the rel attribute
            if (key === 'rel')
              //Get rel value
              rel = value
            //Unquote value and set them
            else params[key] = value
          }
          //Ensure it is an ice server
          if (!rel) continue
          if (!links[rel]) links[rel] = []
          //Add to config
          links[rel].push({ url, params })
        } catch (e) {
          console.error(e)
        }
      }
    }

    //Get extensions url
    if (links.hasOwnProperty(Extensions.Core.ServerSentEvents))
      //Get url
      this.eventsUrl = new URL(
        links[Extensions.Core.ServerSentEvents][0].url,
        url
      )

    //If we have an event url
    if (this.eventsUrl) {
      //Get supported events
      const events = links[Extensions.Core.ServerSentEvents][0].params.events
        ? links[Extensions.Core.ServerSentEvents][0].params.events.split(',')
        : ['active', 'inactive', 'layers', 'viewercount']
      //Request headers
      const headers = {
        'Content-Type': 'application/json'
      }

      //If token is set
      if (this.token) headers['Authorization'] = 'Bearer ' + this.token

      //Do the post request to the whep resource
      fetch(this.eventsUrl, {
        method: 'POST',
        body: JSON.stringify(events),
        headers,
        signal
      }).then((fetched) => {
        //If the event channel could be created
        if (!fetched.ok) return
        //If we were stopped while the request was in flight
        if (!this.pc) return
        //Get the resource url
        const sseUrl = new URL(fetched.headers.get('location'), this.eventsUrl)
        //Open it
        this.eventSource = new EventSource(sseUrl)
        //Listen for events
        this.eventSource.onmessage = (event) => {
          this.dispatchEvent(event)
        }
      }).catch((error) => {
        if (error?.name === 'AbortError') return
        console.warn('WHEP SSE registration failed', error)
      })
    }

    //Get current config
    const config = pc.getConfiguration()

    //If it has ice server info and it is not overriden by the client
    if (
      (!config.iceServer || !config.iceServer.length) &&
      links.hasOwnProperty('ice-server')
    ) {
      //ICe server config
      config.iceServers = []

      //For each one
      for (const server of links['ice-server']) {
        try {
          //Create ice server
          const iceServer = {
            urls: server.url
          }
          //For each other param
          for (const [key, value] of Object.entries(server.params)) {
            //Get key in cammel case
            const cammelCase = key.replace(/([-_][a-z])/gi, ($1) =>
              $1.toUpperCase().replace('-', '').replace('_', '')
            )
            //Unquote value and set them
            iceServer[cammelCase] = value
          }
          //Add to config
          config.iceServers.push(iceServer)
        } catch {
          //Ignore errors
        }
      }

      //If any configured
      if (config.iceServers.length)
        //Set it
        pc.setConfiguration(config)
    }

    //Get the SDP answer
    const answer = await fetched.text()

    //And set remote description
    await pc.setRemoteDescription({ type: 'answer', sdp: answer })
  }

  async stop() {
    if (!this.pc) {
      // Already stopped
      return
    }

    //Close the server sent event channel
    if (this.eventSource) {
      this.eventSource.close()
      this.eventSource = null
    }

    //Close peerconnection
    this.pc.close()

    //Null
    this.pc = null

    //If we don't have the resource url
    if (!this.resourceURL)
      throw new Error('WHEP resource url not available yet')

    //Request headers
    const headers = {}

    //If token is set
    if (this.token) headers['Authorization'] = 'Bearer ' + this.token

    //Send a delete
    await fetch(this.resourceURL, {
      method: 'DELETE',
      headers
    })
  }
}
