import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Diagram } from '@/api/diagrams'
import { layoutSvg } from './diagramSvg'

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    measureText: (text: string) => ({ width: text.length * 10 }),
  } as CanvasRenderingContext2D)
})
afterEach(() => vi.restoreAllMocks())

function diagram(): Diagram {
  return {
    title: '独立节点形状', input_type: 'work', input_id: 'w', template: 'flowchart',
    source_title: '资料', scope: '全部', evidence: [],
    nodes: Array.from({ length: 3 }, (_, i) => ({
      order: i + 1, time: null, text: '每个节点保留自己的形状与尺寸。',
      evidence_ids: [], status: 'needs_review', shape: 'rounded',
    })),
  }
}

it.each(['pill', 'diamond'] as const)('changing one node to %s keeps other node dimensions', shape => {
  const data = diagram()
  const before = layoutSvg(data)
  data.nodes[0].shape = shape
  const after = layoutSvg(data)
  expect(after.nodes[0].height).toBeGreaterThan(before.nodes[0].height)
  for (const i of [1, 2]) {
    expect(data.nodes[i].shape).toBe('rounded')
    expect(after.nodes[i].height).toBe(before.nodes[i].height)
    expect(after.nodes[i].width).toBe(before.nodes[i].width)
  }
})

it('preserves another node manual position and height when changing a shape', () => {
  const data = diagram()
  data.nodes[1].position = { x: 400, y: 250 }
  data.nodes[1].height = 190
  const before = layoutSvg(data).nodes[1]
  data.nodes[0].shape = 'diamond'
  const after = layoutSvg(data).nodes[1]
  expect({ x: after.x, y: after.y, height: after.height }).toEqual({
    x: before.x, y: before.y, height: before.height,
  })
})
