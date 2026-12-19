import { expect, test } from "bun:test"
import { simplify } from "lib/geometry"
import { SingleLayerGridRouter, type SimpleRouteJson } from "lib/index"

const baseInput = (): SimpleRouteJson => ({
  layerCount: 1,
  minTraceWidth: 0.2,
  bounds: { minX: -5, maxX: 5, minY: -4, maxY: 4 },
  obstacles: [],
  connections: [
    {
      name: "sig",
      pointsToConnect: [
        { x: -3, y: 0, layer: "top" },
        { x: 3, y: 0, layer: "top" },
      ],
    },
  ],
})

test("simplify preserves 90-degree corners on fine grids and removes collinear points", () => {
  const fineCorner = [
    { x: 0, y: 0 },
    { x: 1e-5, y: 0 },
    { x: 1e-5, y: 1e-5 },
  ]
  expect(simplify(fineCorner)).toEqual(fineCorner)

  const collinear = [
    { x: 0, y: 0 },
    { x: 1e-5, y: 0 },
    { x: 2e-5, y: 0 },
  ]
  expect(simplify(collinear)).toEqual([
    { x: 0, y: 0 },
    { x: 2e-5, y: 0 },
  ])
})

test("rejects invalid minBoardEdgeClearance instead of silently disabling edge clearance", () => {
  for (const minBoardEdgeClearance of [
    Number.NaN,
    -0.5,
    Number.POSITIVE_INFINITY,
  ]) {
    const input = baseInput()
    input.minBoardEdgeClearance = minBoardEdgeClearance
    const solver = new SingleLayerGridRouter(input)
    solver.solve()
    expect(solver.failed).toBe(true)
    expect(solver.solved).toBe(false)
    expect(solver.error).toContain("Invalid")
  }
})

test("rejects invalid maxAttempts and maxGridCells immediately during setup", () => {
  for (const maxAttempts of [
    Number.NaN,
    Number.POSITIVE_INFINITY,
    0,
    -1,
    1.5,
  ]) {
    const input = baseInput()
    input.obstacles.push({
      type: "rect",
      center: { x: 0, y: 0 },
      width: 1,
      height: 8,
      layers: ["top"],
      connectedTo: [],
    })
    const solver = new SingleLayerGridRouter(input, { maxAttempts })
    solver.MAX_ITERATIONS = 50
    solver.solve()
    expect(solver.failed).toBe(true)
    expect(solver.iterations).toBeLessThanOrEqual(1)
    expect(solver.error).toContain("Invalid")
  }

  for (const maxGridCells of [Number.NaN, 0, -10]) {
    const solver = new SingleLayerGridRouter(baseInput(), { maxGridCells })
    solver.solve()
    expect(solver.failed).toBe(true)
    expect(solver.error).toContain("Invalid")
  }
})

test("rejects non-positive trace widths and negative clearance margins", () => {
  const negWidth = baseInput()
  negWidth.connections[0]!.width = -0.2
  const s1 = new SingleLayerGridRouter(negWidth)
  s1.solve()
  expect(s1.failed).toBe(true)

  const zeroNominal = baseInput()
  zeroNominal.nominalTraceWidth = 0
  const s2 = new SingleLayerGridRouter(zeroNominal)
  s2.solve()
  expect(s2.failed).toBe(true)

  const negMargin = baseInput()
  negMargin.defaultObstacleMargin = -0.1
  const s3 = new SingleLayerGridRouter(negMargin)
  s3.solve()
  expect(s3.failed).toBe(true)
})
