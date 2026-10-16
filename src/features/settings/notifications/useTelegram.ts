import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { isApiError } from '@/api/http.ts'
import { notificationsApi } from '@/api/notifications.ts'
import type { TelegramLink } from '@/api/types.ts'

export const PREFERENCES_KEY = ['notification-preferences']

/** The link comes from the server, but only ever points at Telegram. */
function isTelegramLink(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 't.me'
  } catch {
    return false
  }
}

function telegramFailure(error: unknown): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  if (error.status === 409) return 'Telegram сейчас не настроен'
  if (error.status === 429) return 'Слишком много попыток.'
  return error.detail || 'Запрос не выполнен'
}

/** When the deep link stops working; preferences are polled until then. */
function linkDeadline(link: TelegramLink): number {
  const seconds = Number.parseInt(link.expires_in, 10)
  return Date.now() + (Number.isFinite(seconds) ? seconds : 900) * 1000
}

type Waiting = (until: number | null) => void

function useDropWhenLinked(linked: boolean, setLink: (link: null) => void, setWaitingUntil: Waiting) {
  useEffect(() => {
    if (!linked) return
    setLink(null)
    setWaitingUntil(null)
  }, [linked, setLink, setWaitingUntil])
}

type SetError = (text: string | null) => void

/** One Telegram request at a time; its failure becomes the section's error. */
function useTelegramTask(setError: SetError) {
  const [pending, setPending] = useState(false)
  async function run(task: () => Promise<void>) {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await task()
    } catch (error) {
      setError(telegramFailure(error))
    } finally {
      setPending(false)
    }
  }
  return { pending, run }
}

/** Getting a deep link to the bot; once the chat is linked the link is dropped. */
function useLinking(linked: boolean, setWaitingUntil: Waiting, setError: SetError) {
  const [link, setLink] = useState<TelegramLink | null>(null)
  const task = useTelegramTask(setError)
  useDropWhenLinked(linked, setLink, setWaitingUntil)
  const connect = () =>
    task.run(async () => {
      const next = await notificationsApi.linkTelegram({ auth: true })
      if (!next || !isTelegramLink(next.deep_link)) return setError('Не удалось получить ссылку на Telegram')
      setLink(next)
      setWaitingUntil(linkDeadline(next))
    })
  return { link, linkPending: task.pending, connect }
}

function useUnlinking(setError: SetError) {
  const queryClient = useQueryClient()
  const task = useTelegramTask(setError)
  const disconnect = () =>
    task.run(async () => {
      await notificationsApi.unlinkTelegram({ auth: true })
      await queryClient.invalidateQueries({ queryKey: PREFERENCES_KEY })
    })
  return { unlinkPending: task.pending, disconnect }
}

export function useTelegram(linked: boolean, setWaitingUntil: Waiting) {
  const [error, setError] = useState<string | null>(null)
  const linking = useLinking(linked, setWaitingUntil, setError)
  const unlinking = useUnlinking(setError)
  return { linked, error, ...linking, ...unlinking }
}

export type TelegramState = ReturnType<typeof useTelegram>
