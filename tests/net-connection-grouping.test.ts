import { expect, test } from "bun:test"
import { SingleLayerGridRouter } from "../lib"
import { groupConnections } from "../lib/group-connections"

test("merges shared netConnectionName and pointId nets without colliding empty or unprefixed keys", async () => {
  const unmerged = groupConnections([
    {
      name: "port_0",
      rootConnectionName: "",
      pointsToConnect: [
        { x: -4, y: -2, layer: "top", pcb_port_id: "" },
        { x: -2, y: -2, layer: "top" },
      ],
    },
    {
      name: "vcc",
      rootConnectionName: "",
      pointsToConnect: [
        { x: 2, y: 2, layer: "top", pcb_port_id: "port_0" },
        { x: 4, y: 2, layer: "top" },
      ],
    },
  ])
  expect(unmerged).toHaveLength(2)

  const solver = new SingleLayerGridRouter({
    layerCount: 1,
    minTraceWidth: 0.2,
    bounds: { minX: -5, maxX: 5, minY: -5, maxY: 5 },
    obstacles: [
      {
        type: "rect",
        center: { x: 0, y: 0 },
        width: 0.8,
        height: 0.8,
        layers: ["top"],
        connectedTo: ["source_net_gnd"],
      },
    ],
    connections: [
      {
        name: "gnd_a",
        netConnectionName: "source_net_gnd",
        pointsToConnect: [
          { x: -3, y: -2, layer: "top", pointId: "pt_gnd_0" },
          { x: 3, y: 2, layer: "top" },
        ],
      },
      {
        name: "gnd_b",
        netConnectionName: "source_net_gnd",
        pointsToConnect: [
          { x: -3, y: 2, layer: "top" },
          { x: 3, y: -2, layer: "top" },
        ],
      },
    ],
  })

  solver.solve()
  expect(solver.failed).toBe(false)
  expect(solver.solved).toBe(true)
  expect(solver.getOutput().length).toBeGreaterThanOrEqual(3)

  await expect(solver.visualize()).toMatchGraphicsSvg(import.meta.path, {
    svgName: "net-connection-grouping",
  })
})
