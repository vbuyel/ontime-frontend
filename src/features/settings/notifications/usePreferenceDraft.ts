import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { isApiError } from '@/api/http.ts'
import { notificationsApi } from '@/api/notifications.ts'
import type { NotificationPreferences } from '@/api/types.ts'
import { PREFERENCES_KEY } from '@/features/settings/notifications/useTelegram.ts'

/** The two switches as edited, kept in step with the stored preferences. */
function useSwitches(stored: NotificationPreferences) {
  const [email, setEmail] = useState<boolean | null>(null)
  const [telegram, setTelegram] = useState<boolean | null>(null)
  useEffect(() => {
    setEmail(stored.email_enabled)
    setTelegram(stored.telegram_enabled)
  }, [stored])
  const selectedEmail = email ?? stored.email_enabled
  const selectedTelegram = telegram ?? stored.telegram_enabled
  const dirty = selectedEmail !== stored.email_enabled || selectedTelegram !== stored.telegram_enabled
  return { selectedEmail, selectedTelegram, setEmail, setTelegram, dirty }
}

type Switches = ReturnType<typeof useSwitches>

/** Stores both switches; the answer becomes the stored preferences. */
function useStore(switches: Switches) {
  const queryClient = useQueryClient()
  return async () => {
    const body = { email_enabled: switches.selectedEmail, telegram_enabled: switches.selectedTelegram }
    queryClient.setQueryData(PREFERENCES_KEY, await notificationsApi.updatePreferences(body, { auth: true }))
  }
}

type SaveState = { pending: boolean; saved: boolean; failure: string | null }

function saveError(error: unknown): string {
  return isApiError(error) ? error.detail || 'Не удалось сохранить' : 'Нет соединения с сервером'
}

function useSave(switches: Switches) {
  const store = useStore(switches)
  const [state, setState] = useState<SaveState>({ pending: false, saved: false, failure: null })
  async function save() {
    if (!switches.dirty || state.pending) return
    setState({ pending: true, saved: false, failure: null })
    try {
      await store()
      setState({ pending: false, saved: true, failure: null })
    } catch (error) {
      setState({ pending: false, saved: false, failure: saveError(error) })
    }
  }
  const setSaved = (saved: boolean) => setState((current) => ({ ...current, saved }))
  return { ...state, setSaved, save }
}

/** Editing and saving the email and Telegram switches; a change hides "saved". */
export function usePreferenceDraft(stored: NotificationPreferences) {
  const switches = useSwitches(stored)
  const saving = useSave(switches)
  function selectEmail(value: boolean) {
    saving.setSaved(false)
    switches.setEmail(value)
  }
  function selectTelegram(value: boolean) {
    saving.setSaved(false)
    switches.setTelegram(value)
  }
  return { ...switches, ...saving, selectEmail, selectTelegram }
}

export type PreferenceDraft = ReturnType<typeof usePreferenceDraft>
