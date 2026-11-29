import type { Connection } from "./types"

/** Core often emits one connection per trace, even when they share a port or net.
 * Join shared electrical terminals, ports, and net/root aliases transitively.
 */
export function groupConnections(connections: Connection[]): Connection[][] {
  const parent: number[] = []
  for (let i = 0; i < connections.length; i++) parent.push(i)

  const identities: Record<string, number> = Object.create(null)

  for (let i = 0; i < connections.length; i++) {
    const conn = connections[i]
    if (!conn) continue
    const tokens: string[] = []
    if (conn.name) tokens.push(`conn:${conn.name}`)
    if (conn.rootConnectionName) tokens.push(`conn:${conn.rootConnectionName}`)
    if (conn.netConnectionName) tokens.push(`net:${conn.netConnectionName}`)
    for (const merged of conn.mergedConnectionNames ?? []) {
      if (merged) tokens.push(`conn:${merged}`)
    }
    for (const pt of conn.pointsToConnect) {
      if (pt.pcb_port_id) tokens.push(`port:${pt.pcb_port_id}`)
      if (pt.pointId) tokens.push(`point:${pt.pointId}`)
      const nx = pt.x === 0 ? 0 : pt.x
      const ny = pt.y === 0 ? 0 : pt.y
      tokens.push(`terminal:${pt.layer}:${nx}:${ny}`)
    }

    for (const token of tokens) {
      const previous = identities[token]
      if (previous !== undefined) {
        let rootI = i
        while (parent[rootI] !== rootI) {
          const nextI = parent[rootI] ?? rootI
          parent[rootI] = parent[nextI] ?? nextI
          rootI = nextI
        }
        let rootPrev = previous
        while (parent[rootPrev] !== rootPrev) {
          const nextPrev = parent[rootPrev] ?? rootPrev
          parent[rootPrev] = parent[nextPrev] ?? nextPrev
          rootPrev = nextPrev
        }
        parent[rootI] = rootPrev
      } else {
        identities[token] = i
      }
    }
  }

  const groupsByRoot: Record<number, Connection[]> = Object.create(null)
  const orderedRoots: number[] = []
  for (let i = 0; i < connections.length; i++) {
    const conn = connections[i]
    if (!conn) continue
    let rootI = i
    while (parent[rootI] !== rootI) {
      const nextI = parent[rootI] ?? rootI
      parent[rootI] = parent[nextI] ?? nextI
      rootI = nextI
    }
    const existing = groupsByRoot[rootI]
    if (existing) {
      existing.push(conn)
    } else {
      groupsByRoot[rootI] = [conn]
      orderedRoots.push(rootI)
    }
  }

  const result: Connection[][] = []
  for (const rootId of orderedRoots) {
    const group = groupsByRoot[rootId]
    if (group) result.push(group)
  }
  return result
}
