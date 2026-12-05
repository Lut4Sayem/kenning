import { describe, expect, it, vi } from 'vitest'
import { createPreviewJob, MAX_PREVIEW } from './preview'

function setup(svg: (scale: number) => string = () => '<svg/>') {
  let t = 0
  const make = vi.fn(async (scale: number) => svg(scale))
  const put = vi.fn(async () => {})
  const job = createPreviewJob(make, put, () => t)
  return { job, make, put, advance: (ms: number) => (t += ms) }
}

describe('preview job', () => {
  it('noUploadWithoutChange', async () => {
    const { job, put, advance } = setup()
    advance(120_000)
    await job.flush()
    expect(put).not.toHaveBeenCalled()
  })

  it('atMostOncePerMinute', async () => {
    const { job, put, advance } = setup()
    advance(60_000)
    job.changed()
    await job.flush()
    advance(10_000)
    job.changed()
    advance(10_000)
    job.changed()
    await Promise.resolve()
    expect(put).toHaveBeenCalledTimes(1)
    advance(60_000)
    job.changed()
    await job.flush()
    expect(put).toHaveBeenCalledTimes(2)
  })

  it('flushOnHide', async () => {
    const { job, put, advance } = setup()
    advance(5_000)
    job.changed()
    expect(put).not.toHaveBeenCalled()
    await job.flush()
    expect(put).toHaveBeenCalledTimes(1)
    await job.flush()
    expect(put).toHaveBeenCalledTimes(1)
  })

  it('retriesSmallerOnceThenGivesUp', async () => {
    const big = 'x'.repeat(MAX_PREVIEW + 1)
    const { job, make, put } = setup(() => big)
    job.changed()
    await job.flush()
    expect(make.mock.calls.map((c) => c[0])).toEqual([1, 0.5])
    expect(put).not.toHaveBeenCalled()

    const half = setup((scale) => (scale === 1 ? big : '<svg/>'))
    half.job.changed()
    await half.job.flush()
    expect(half.put).toHaveBeenCalledWith('<svg/>')
  })
})
