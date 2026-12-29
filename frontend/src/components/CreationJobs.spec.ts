import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { request } from '@/api/client'
import CreationJobs from './CreationJobs.vue'
vi.mock('@/api/client', () => ({ request: vi.fn() }))
const job = { id: 'job-1', topic: '测试文章', attempt: 2, created_at: '2026-12-29T00:00:00Z', status: 'completed', current_step: 'completed', has_draft: true }
afterEach(() => vi.restoreAllMocks())
it.each(['completed', 'failed', 'cancelled'])('checks tasks that leave the active filter: %s', async status => {
  vi.useFakeTimers()
  const view = mount(CreationJobs, { props: { signal: new AbortController().signal } })
  try {
    vi.mocked(request).mockReset()
      .mockResolvedValueOnce([{ ...job, status: 'running', has_draft: false }])
      .mockResolvedValueOnce([{ ...job, status: 'running', has_draft: false }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce({ ...job, status })
    await view.get('button').trigger('click'); await flushPromises()
    await view.findAll('button').find(button => button.text() === '进行中')!.trigger('click')
    await flushPromises()
    await vi.advanceTimersByTimeAsync(2500); await flushPromises()
    expect(request).toHaveBeenLastCalledWith('/workflow/jobs/job-1', expect.anything(), { private: true })
    expect(view.find('article').exists()).toBe(false)
    expect(view.text().includes('已完成 1 项创作，可导入正文。')).toBe(status === 'completed')
    await vi.advanceTimersByTimeAsync(2500)
    expect(request).toHaveBeenCalledTimes(4)
  } finally {
    view.unmount()
    vi.useRealTimers()
  }
})
it('confirms deletion and reloads the task list', async () => {
 vi.mocked(request).mockReset().mockResolvedValueOnce([job]).mockResolvedValueOnce(undefined).mockResolvedValueOnce([])
 vi.spyOn(window, 'confirm').mockReturnValue(true)
 const view = mount(CreationJobs, { props: { signal: new AbortController().signal } })
 await view.get('button').trigger('click'); await flushPromises()
 await view.get('.job-delete').trigger('click'); await flushPromises()
 expect(request).toHaveBeenCalledWith('/workflow/jobs/job-1?attempt=2', expect.objectContaining({ method: 'DELETE' }), { private: true })
 expect(view.find('article').exists()).toBe(false)
 expect(view.text()).toContain('暂无任务')
 view.unmount()
})
it('keeps the task when deletion is cancelled', async () => {
 vi.mocked(request).mockReset().mockResolvedValue([job]);vi.spyOn(window, 'confirm').mockReturnValue(false)
 const view = mount(CreationJobs, { props: { signal: new AbortController().signal } })
 await view.get('button').trigger('click');await flushPromises();await view.get('.job-delete').trigger('click')
 expect(request).toHaveBeenCalledTimes(1)
 expect(view.text()).toContain('测试文章');view.unmount()
})
it('does not offer deletion for a running task', async () => {
 vi.mocked(request).mockReset().mockResolvedValue([{ ...job, status: 'running' }])
 const view = mount(CreationJobs, { props: { signal: new AbortController().signal } })
 await view.get('button').trigger('click');await flushPromises()
 expect(view.find('.job-delete').exists()).toBe(false);view.unmount()
})
it('searches across pages, filters and resets without sending a previous offset', async () => {
  vi.mocked(request).mockReset().mockResolvedValueOnce(Array.from({ length: 21 }, (_, i) => ({ ...job, id: String(i) })))
    .mockResolvedValueOnce([job]).mockResolvedValueOnce([]).mockResolvedValueOnce([job])
  const view = mount(CreationJobs, { props: { signal: new AbortController().signal } })
  const click = async (label: string) => {
    await view.findAll('button').find(b => b.text() === label)!.trigger('click')
    await flushPromises()
  }
  await click('我的创作任务')
  expect(view.findAll('article')).toHaveLength(20)
  await click('下一页')
  expect(vi.mocked(request).mock.calls[1][0]).toContain('offset=20')
  await view.get('input').setValue('50%')
  await click('失败')
  expect(vi.mocked(request).mock.calls[2][0]).toContain('offset=0&limit=21&status=failed&q=50%25')
  await click('清除筛选')
  expect(view.get('input').element.value).toBe('')
  expect(view.text()).toContain(job.topic)
  view.unmount()
})
